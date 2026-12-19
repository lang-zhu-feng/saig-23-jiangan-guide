"""Recheck the 08 export against government originals and the recorded map evidence."""
import csv, json, math, hashlib
from pathlib import Path
from verify_sources07 import main as verify_articles
from locations08 import ROWS, LIST

# Public DMS values transcribed from the individual entries of the linked list.
# Latitude minutes 35, longitude minutes 17. These are used to detect transcription errors.
SECONDS={'B':(20.2,41.2),'40':(3.7,33.7),'41':(4.8,41.4),'42':(29.6,53.4),
         '43':(36.6,57.0),'44':(2.9,34.6),'47':(42.0,52.9),'52':(12.8,25.4)}
def street_offset(features,address,x,y):
    """Road-centreline consistency check only. Does not locate a building entrance."""
    best=None
    for layer,_,name,line in features:
        if layer!='transportation_name' or not name or name not in address:continue
        for a,b in zip(line,line[1:]):
            ax,ay=(a[0]-x)*95700,(a[1]-y)*111200
            dx,dy=(b[0]-a[0])*95700,(b[1]-a[1])*111200
            t=max(0,min(1,-(ax*dx+ay*dy)/max(1,dx*dx+dy*dy)))
            d=math.hypot(ax+t*dx,ay+t*dy)
            if best is None or d<best[0]:best=(d,name)
    assert best and best[0]<100,address
    return {'road':best[1],'distance_to_road_only_m':round(best[0])}

def verify():
    street=Path('streets08.json').read_bytes()
    data=json.loads(street)
    poi=next(path[0] for layer,kind,label,path in data['features'] if layer=='poi' and label=='法国领事馆旧址')
    exported=list(csv.DictReader(open('样例/08-位置依据.csv',encoding='utf-8-sig')))
    assert len(exported)==len(ROWS)==10
    report={'source':LIST,'streetSource':data['source'],'streetLicense':data['license'],
            'streetHash':hashlib.sha256(street).hexdigest(),'features':len(data['features']),
            'method':'8 处与手工摘录的度分秒换算核对，1 处核对 OSM 院区，1 处因门牌冲突排除。未联网重抓社区名录，未到场测绘。','rows':[]}
    for row,(k,(name,address,lon,lat)) in zip(exported,ROWS.items()):
        assert row['政府资料地址']==address and row['地址原文'].startswith('https://www.wuhan.gov.cn/')
        item={'id':k,'name':name,'address':address,'addressSource':row['地址原文'],'locationSource':row['点位链接']}
        if k=='49':
            assert not (row['参考经度 WGS84'] or row['参考纬度 WGS84'] or lon or lat)
            item['method']='门牌分歧，排除点位'
        else:
            if k=='F':
                x,y=poi
                item['method']='OSM poi · 法国领事馆旧址院区'
            else:
                a,b=SECONDS[k]
                x=114+17/60+b/3600
                y=30+35/60+a/3600
                item['method']=f'30°35′{a}″N 114°17′{b}″E'
            item['road_check']=street_offset(data['features'],address,x,y)
            assert abs(float(row['参考经度 WGS84'])-x)<0.00000051
            assert abs(float(row['参考纬度 WGS84'])-y)<0.00000051
        item['ok']=True
        report['rows'].append(item)
    Path('08-位置核对.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print('位置清单 10 条核对完成')
if __name__=='__main__':
    verify()
    verify_articles('08')
