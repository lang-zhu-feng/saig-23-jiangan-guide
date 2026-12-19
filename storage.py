"""SQLite connections are per request. Transactions roll back on failure."""
import sqlite3
from contextlib import contextmanager
from settings import ROOT

@contextmanager
def db(write=False):
    con = sqlite3.connect(ROOT / 'store.db', timeout=15)
    con.row_factory = sqlite3.Row
    try:
        if write:
            con.execute('BEGIN IMMEDIATE')
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise
    finally:
        con.close()

def init(sql):
    ROOT.mkdir(parents=True, exist_ok=True)
    with db(True) as con:
        if con.execute('PRAGMA user_version').fetchone()[0] > 2:
            raise SystemExit('数据版本高于当前应用，请使用匹配的新版程序。')
        con.execute(sql)

