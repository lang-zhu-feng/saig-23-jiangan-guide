"""Extract the local walking map from ODbL OpenStreetMap data in OpenFreeMap vector tiles."""
import gzip, math, json, re
from pathlib import Path
from urllib.request import urlopen, Request

SOURCE='https://tiles.openfreemap.org/planet/20261214_190122_pt/14/'
def num(it):
    x=shift=0
    for b in it:
        x|=(b&127)<<shift
        if b<128:return x
        shift+=7
    return None

def fields(b):
    it=iter(b)
    while (n:=num(it)) is not None:
        t=n&7
        if t==0:v=num(it)
        else:
            size=num(it) if t==2 else {1:8,5:4}[t]
            v=bytes(next(it) for _ in range(size))
        yield n>>3,v

def numbers(b):
    it=iter(b)
    while (v:=num(it)) is not None:yield v

def geom(b):
    it=numbers(b)
    x=y=0
    lines=[]
    for c in it:
        op=c&7
        for _ in range(c>>3):
            if op==7:
                lines[-1].append(lines[-1][0])
                continue
            if op==1:lines.append([])
            dx,dy=next(it),next(it)
            x+=(dx>>1)^-(dx&1)
            y+=(dy>>1)^-(dy&1)
            lines[-1].append((x,y))
    return lines

def world(x,y):
    return round(x*360/16384-180,7),round(math.degrees(math.atan(math.sinh(math.pi*(1-y/8192)))),7)

def tiles():
    for x in (13393,13394):
        for y in (6727,6728,6729):
            p=Path(f'.map08-{x}-{y}.pbf')
            if not p.exists():
                data=urlopen(Request(SOURCE+f'{x}/{y}.pbf',headers={'User-Agent':'JiangAnLocalWalk/1.0 (static heritage map)'}),timeout=30).read()
                if data[:2]==b'\x1f\x8b':data=gzip.decompress(data)
                p.write_bytes(data)
            for n,b in fields(p.read_bytes()):
                if n!=3:continue
                layer=list(fields(b))
                name=dict(layer)[1].decode()
                size=dict(layer).get(5,4096)
                keys=[v.decode() for k,v in layer if k==3]
                values=[dict(fields(v)).get(1,b'').decode() for k,v in layer if k==4]
                for k,v in layer:
                    if k!=2:continue
                    row=dict(fields(v))
                    tags=numbers(row.get(2,b''))
                    props={keys[i]:values[j] for i,j in zip(tags,tags)}
                    lines=[[world(x+dx/size,y+dy/size) for dx,dy in line] for line in geom(row[4])]
                    yield name,props,lines,row.get(1)

def extract():
    rows=[]
    for layer,tags,lines,ref in tiles():
        if layer not in ['water','landcover','transportation','transportation_name','building','water_name','poi']:continue
        kind=tags.get('class','')
        label=tags.get('name','')
        if layer=='poi' and label!='法国领事馆旧址':continue
        if layer=='transportation' and kind in ['rail','transit']:continue
        if layer=='transportation_name' and not label:continue
        for line in lines:
            xs,ys=zip(*line)
            if max(xs)<114.277 or min(xs)>114.315 or max(ys)<30.574 or min(ys)>30.606:continue
            rows.append([layer,kind,label,line])
    Path('streets08.json').write_text(json.dumps({'source':SOURCE,'license':'© OpenStreetMap contributors, ODbL 1.0 / OpenFreeMap © OpenMapTiles','features':rows},ensure_ascii=False,separators=(',',':')),encoding='utf-8')
if __name__=='__main__':extract()
