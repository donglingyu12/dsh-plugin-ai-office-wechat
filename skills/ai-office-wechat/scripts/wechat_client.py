"""Minimal WeChat Official Account API client (Python standard library only).

Implemented endpoints (official API, no browser automation):
  POST /cgi-bin/stable_token                  -> access token
  POST /cgi-bin/material/add_material         -> permanent image material (cover)
  POST /cgi-bin/media/uploadimg               -> image URL for article body
  POST /cgi-bin/draft/add                     -> create a draft
  POST /cgi-bin/freepublish/submit            -> submit a draft for publishing
  POST /cgi-bin/freepublish/get               -> poll a publish job

Official docs are linked in references/wechat-api.md. Access tokens are kept in
memory only and are never written to disk or included in error messages.
"""
from __future__ import annotations

import json
import mimetypes
import re
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

DEFAULT_API_BASE = "https://api.weixin.qq.com"


class WeChatError(Exception):
    """An error returned by WeChat or by the network layer."""

    def __init__(self, message: str, errcode: int | None = None, errmsg: str | None = None):
        super().__init__(message)
        self.errcode = errcode
        self.errmsg = errmsg or message


def _redact(text: str) -> str:
    text = re.sub(r"(access_token=)[^&\s]+", r"\1***", text)
    return text


class WeChatClient:
    def __init__(
        self,
        appid: str,
        secret: str,
        api_base: str = DEFAULT_API_BASE,
        timeout: int = 30,
    ):
        self.appid = appid
        self.secret = secret
        self.api_base = api_base.rstrip("/")
        self.timeout = timeout
        self._token: str | None = None

    # ------------------------------------------------------------------ core
    def _send(self, request: urllib.request.Request) -> dict:
        try:
            with urllib.request.urlopen(request, timeout=self.timeout) as response:
                raw = response.read()
        except urllib.error.HTTPError as exc:
            detail = ""
            try:
                detail = exc.read().decode("utf-8", errors="replace")[:300]
            except Exception:
                pass
            message = _redact(f"微信接口 HTTP {exc.code} {exc.reason} {detail}".strip())
            raise WeChatError(message) from None
        except urllib.error.URLError as exc:
            raise WeChatError(_redact(f"网络请求失败：{exc.reason}")) from None
        except TimeoutError:
            raise WeChatError("网络请求超时，请检查网络后重试") from None
        try:
            data = json.loads(raw.decode("utf-8"))
        except Exception:
            preview = raw[:200].decode("utf-8", errors="replace")
            raise WeChatError(_redact(f"微信接口返回了无法解析的数据：{preview}")) from None
        if not isinstance(data, dict):
            raise WeChatError("微信接口返回了非预期数据")
        errcode = data.get("errcode")
        if errcode not in (None, 0, "0"):
            errmsg = str(data.get("errmsg") or "微信接口报错")
            raise WeChatError(
                _redact(f"微信接口错误 {errcode}: {errmsg}"),
                errcode=int(errcode) if str(errcode).lstrip("-").isdigit() else None,
                errmsg=errmsg,
            )
        return data

    def _json_request(
        self,
        method: str,
        path: str,
        payload: dict | None = None,
        query: dict | None = None,
        auth: bool = True,
    ) -> dict:
        params = dict(query or {})
        if auth:
            params["access_token"] = self.get_access_token()
        url = self.api_base + path
        if params:
            url += "?" + urllib.parse.urlencode(params)
        data = None
        headers = {"Accept": "application/json"}
        if payload is not None:
            data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            headers["Content-Type"] = "application/json; charset=utf-8"
        request = urllib.request.Request(url, data=data, headers=headers, method=method)
        return self._send(request)

    def _upload(self, path: str, query: dict, file_path: str | Path) -> dict:
        """POST one image as multipart/form-data."""
        file_path = Path(file_path)
        if not file_path.is_file():
            raise WeChatError(f"要上传的图片不存在：{file_path}")
        suffix = file_path.suffix.lower()
        content_type = mimetypes.guess_type(file_path.name)[0] or "application/octet-stream"
        if content_type == "image/jpg":
            content_type = "image/jpeg"
        filename = "upload" + (suffix if suffix in (".png", ".jpg", ".jpeg", ".gif", ".bmp") else ".png")
        boundary = "----ai-office-" + uuid.uuid4().hex
        chunks: list[bytes] = []
        chunks.append(f"--{boundary}\r\n".encode("ascii"))
        chunks.append(
            f'Content-Disposition: form-data; name="media"; filename="{filename}"\r\n'.encode("ascii")
        )
        chunks.append(f"Content-Type: {content_type}\r\n\r\n".encode("ascii"))
        chunks.append(file_path.read_bytes())
        chunks.append(b"\r\n")
        chunks.append(f"--{boundary}--\r\n".encode("ascii"))
        body = b"".join(chunks)

        params = dict(query)
        params["access_token"] = self.get_access_token()
        url = self.api_base + path + "?" + urllib.parse.urlencode(params)
        request = urllib.request.Request(
            url,
            data=body,
            headers={
                "Content-Type": f"multipart/form-data; boundary={boundary}",
                "Content-Length": str(len(body)),
                "Accept": "application/json",
            },
            method="POST",
        )
        return self._send(request)

    # ----------------------------------------------------------------- token
    def get_access_token(self, force_refresh: bool = False) -> str:
        if self._token and not force_refresh:
            return self._token
        # stable_token is the recommended replacement for cgi-bin/token.
        response = self._json_request(
            "POST",
            "/cgi-bin/stable_token",
            payload={
                "grant_type": "client_credential",
                "appid": self.appid,
                "secret": self.secret,
                "force_refresh": bool(force_refresh),
            },
            auth=False,
        )
        token = response.get("access_token")
        if not token:
            raise WeChatError("微信未返回 access_token，请检查 AppID/AppSecret")
        self._token = str(token)
        return self._token

    # ------------------------------------------------------------- materials
    def upload_cover(self, image_path: str | Path) -> dict:
        """Upload a permanent image material; returns media_id + url."""
        response = self._upload(
            "/cgi-bin/material/add_material",
            {"type": "image"},
            image_path,
        )
        if not response.get("media_id"):
            raise WeChatError("上传封面成功但未返回 media_id")
        return response

    def upload_article_image(self, image_path: str | Path) -> dict:
        """Upload an in-article image; returns a WeChat-hosted url."""
        response = self._upload("/cgi-bin/media/uploadimg", {}, image_path)
        if not response.get("url"):
            raise WeChatError("正文图片上传成功但未返回 url")
        return response

    # ----------------------------------------------------------------- draft
    def add_draft(self, article: dict) -> dict:
        response = self._json_request("POST", "/cgi-bin/draft/add", payload={"articles": [article]})
        if not response.get("media_id"):
            raise WeChatError("新增草稿成功但未返回 media_id")
        return response

    # -------------------------------------------------------------- publish
    def submit_publish(self, draft_media_id: str) -> dict:
        response = self._json_request(
            "POST",
            "/cgi-bin/freepublish/submit",
            payload={"media_id": draft_media_id},
        )
        if response.get("publish_id") is None:
            raise WeChatError("提交发布成功但未返回 publish_id")
        return response

    def get_publish_status(self, publish_id: str) -> dict:
        return self._json_request(
            "POST",
            "/cgi-bin/freepublish/get",
            payload={"publish_id": str(publish_id)},
        )
