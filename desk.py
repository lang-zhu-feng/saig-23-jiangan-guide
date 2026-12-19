"""Local evidence checks. No visitor message, question or audio is stored."""
from core import ROOT, db, digest, secrets, time, require, clean, pack, unpack

ROLES = {'guide': '讲解员', 'review': '资料核对员'}
ACTIONS = {'/login', '/logout', '/desk', '/submit', '/resolve', '/seen'}

def setup():
    with db() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS staff(
            role TEXT PRIMARY KEY, fingerprint TEXT UNIQUE NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions(
            token TEXT PRIMARY KEY, role TEXT NOT NULL, expires INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS reviews(
            num INTEGER PRIMARY KEY, site TEXT, kind TEXT, fact TEXT,
            reason TEXT, author TEXT, created INTEGER, state TEXT DEFAULT 'pending',
            reviewer TEXT, finished INTEGER, seen INTEGER);
        CREATE UNIQUE INDEX IF NOT EXISTS open_fact ON reviews(site,kind) WHERE state='pending';
        PRAGMA user_version=2;
        """)
        for role in ROLES:
            if c.execute("SELECT 1 FROM staff WHERE role=?", (role,)).fetchone():
                continue
            keyfile = ROOT / (role+'.key')
            with keyfile.open('x', encoding='ascii') as out:
                key = secrets.token_urlsafe(30)
                out.write(key)
            c.execute("INSERT INTO staff VALUES (?,?)", (role,digest(key.encode())))
            c.commit()

def authorize(ok, message='此账号无权执行该操作'):
    if not ok:
        raise PermissionError(message)

def dispatch(path, a, sid, sites):
    now = int(time.time())
    with db(path != '/desk') as c:
        if path in ('/login','/logout'):
            role = None
            if path == '/login':
                key=a.get('key')
                authorize(isinstance(key,str) and key.strip(),'请输入管理员分配的工作凭据。')
                import re
                authorize(re.fullmatch(r'[A-Za-z0-9_-]{40}',key.strip()),'凭据应为40位字母、数字、下划线或短横线，请完整复制。')
                match = c.execute('SELECT role FROM staff WHERE fingerprint=?',
                                  (digest(key.strip().encode()),)).fetchone()
                authorize(match, '凭据不匹配，请向管理员核对本服务的工作凭据后重新输入。')
                role = match[0]
            c.execute('DELETE FROM sessions WHERE token=? OR expires<=?', (sid,now))
            fresh = secrets.token_hex(24)
            if role:
                c.execute('INSERT INTO sessions VALUES (?,?,?)',
                          (digest(fresh.encode()), role, now+8*3600))
            return {'ok':True, '_sid':fresh}
        session = c.execute('SELECT role FROM sessions WHERE token=? AND expires>?', (sid,now)).fetchone()
        if path == '/desk' and not session:
            return {'role':None}
        authorize(session,'请先登录工作台。')
        role = session[0]
        if path == '/desk':
            items = []
            for row in c.execute('SELECT * FROM reviews ORDER BY num DESC'):
                item = dict(row)
                item['fact'] = unpack(item['fact'])
                items.append(item)
            return {'role':role, 'label':ROLES[role], 'items':items}
        if path == '/submit':
            authorize(role=='guide')
            site,kind,reason = a.get('site'),a.get('kind'),a.get('reason')
            require(isinstance(site,str) and site in sites,'请返回导览页重新选择建筑。')
            require(reason in ('核对年代','核对地址','核对译文','核对引文'),'请选择核对原因。')
            fact = next((f for f in sites[site]['facts'] if f['kind']==kind),None)
            require(fact and a.get('version')==fact['version'], '资料已变更，请刷新页面。')
            cur=c.execute("""INSERT OR IGNORE INTO reviews(site,kind,fact,reason,author,created)
                             VALUES(?,?,?,?,?,?)""",(site,kind,pack(fact),reason,role,now))
            require(cur.rowcount,'这条史实已有待办，请查看核对进度。')
            return {'num':cur.lastrowid}
        if path == '/resolve':
            authorize(role=='review')
            require(a['state'] in ('matched','recheck'))
            cur=c.execute("""UPDATE reviews SET state=?,reviewer=?,finished=?
                             WHERE num=? AND state='pending'""",(a['state'],role,now,a['num']))
        else:
            authorize(path=='/seen' and role=='guide')
            cur=c.execute("""UPDATE reviews SET seen=? WHERE num=? AND author=?
                             AND state!='pending' AND seen IS NULL""",(now,a['num'],role))
        require(cur.rowcount,'任务状态已更新，请刷新工作台。')
        return {'ok':True}
