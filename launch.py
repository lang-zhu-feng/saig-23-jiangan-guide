"""Start the local guide, or reopen this copy with the same data directory."""
import http.client
import json
import runpy
import sqlite3
import sys
import webbrowser
from settings import BASE, HEADLESS, HERE, HOST, PORT
from version23 import signature

def start():
    desk = '--desk' in sys.argv
    client = http.client.HTTPConnection(HOST, PORT, timeout=3)
    try:
        client.request('GET', '/health')
        response = client.getresponse()
        if response.status != 200:
            raise ValueError()
        state = json.loads(response.read(4096))
        if state.get('project') != 23 or state.get('revision') != signature():
            raise ValueError()
    except ConnectionRefusedError:
        print('正在启动听见江岸，请保留此窗口。按 Ctrl+C 停止服务。', flush=True)
        sys.argv = ['app.py'] + ([] if HEADLESS else ['--open']) + (['--desk'] if desk else [])
        runpy.run_path(str(HERE/'app.py'), run_name='__main__')
        return
    except (OSError, ValueError, AttributeError, http.client.HTTPException):
        raise SystemExit(f'端口 {PORT} 有其他服务、旧版或不同数据目录。请核对原窗口，或更换 APP_PORT。') from None
    finally:
        client.close()
    target = BASE + ('/#desk' if desk else '/')
    print('听见江岸正在复用 ' + target, flush=True)
    if not HEADLESS and not webbrowser.open_new_tab(target):
        print('请在浏览器打开以上本机地址。')

if __name__ == '__main__':
    try:
        start()
    except (OSError, sqlite3.Error):
        raise SystemExit('启动失败。请检查端口、程序文件、数据目录权限，确认数据库与工作凭据来自同一备份。') from None
