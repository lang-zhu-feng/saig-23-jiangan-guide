import hashlib
from pathlib import Path

def signature():
    root=Path(__file__).resolve().parent
    files=['settings.py','storage.py','version23.py','ui.js','theme09.css','app.py','core.py','questions.py','evidence.py','desk.py','guide.html','guide.js','desk.js','guide.css','voice.ps1','walk08.js','walk08.css','locations08.py','streets08.json']
    from settings import ROOT
    scope = str(root.resolve()) + '\\n' + str(ROOT.resolve())
    return hashlib.sha256(scope.encode() + b''.join((root/name).read_bytes() for name in files)).hexdigest()[:16]
