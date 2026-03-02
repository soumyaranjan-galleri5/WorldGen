import ipaddress
import socket
import urllib.parse
import requests
from PIL import Image
from io import BytesIO


def _is_safe_url(url: str) -> bool:
    """Block requests to private/internal networks to prevent SSRF."""
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme not in ("http", "https"):
        return False
    hostname = parsed.hostname
    if not hostname:
        return False
    try:
        resolved_ip = socket.gethostbyname(hostname)
        ip = ipaddress.ip_address(resolved_ip)
        return ip.is_global
    except (socket.gaierror, ValueError):
        return False


def download_image(url: str) -> Image.Image:
    if not _is_safe_url(url):
        raise ValueError(f"URL blocked: must be a public HTTP(S) URL")
    response = requests.get(url, timeout=30)
    if response.status_code != 200:
        raise Exception(f"Failed to download image. Status code: {response.status_code}")
    return Image.open(BytesIO(response.content))