"""Windows localhost configuration. No service account or API keys in code."""
import os
from pathlib import Path

HERE = Path(__file__).resolve().parent
HOST = '127.0.0.1'
try:
    PORT = int(os.environ.get('APP_PORT', '8623'))
    if not 1 <= PORT <= 65535:
        raise ValueError()
except ValueError:
    raise SystemExit('APP_PORT 请填入 1 至 65535 之间的空闲端口。') from None
BASE = f'http://{HOST}:{PORT}'
COOKIE = f'local23_{PORT}'

def data_dir():
    override = os.environ.get('APP_DATA', '').strip()
    if override:
        return (HERE / override).resolve()
    legacy = HERE / 'data'
    if (legacy / 'store.db').is_file():
        return legacy
    return Path(os.environ.get('LOCALAPPDATA') or Path.home()) / 'JiangAnWalk' / 'data'

ROOT = data_dir()
HEADLESS = os.getenv('APP_NO_OPEN') == '1' or bool(os.getenv('SAIG_HEADLESS')) or os.getenv('SAIG_NO_OPEN') == '1'

