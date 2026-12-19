"""Public reference points. Coordinates are [longitude,latitude] in WGS84."""
from urllib.parse import quote

LIST='https://zh.wikipedia.org/wiki/'+quote('江岸区各级文物保护单位列表')
OSM='https://www.openstreetmap.org/#map=19/30.5904385/114.2952025'
# Community map coordinates, not a claim of official survey or current entrance.
ROWS={
 'B':('巴公房子','鄱阳街、洞庭街、兰陵路及黎黄陂路交会一带',114.294778,30.588944),
 'F':('法国领事馆旧址','洞庭街81号院内',114.2952025,30.5904385),
 '40':('平和打包厂旧址','青岛路10至12号',114.292694,30.584361),
 '41':('亚细亚火油公司汉口分公司旧址','天津路1号',114.294833,30.584667),
 '42':('东方汇理银行汉口支行旧址','沿江大道171号',114.298167,30.591556),
 '43':('立兴洋行汉口分行旧址','沿江大道183号',114.299167,30.593500),
 '44':('保安洋行旧址','青岛路8号',114.292944,30.584139),
 '47':('汉口国民政府外交部旧址','一元路5号',114.298028,30.595000),
 '49':('汉口俄租界巡捕房旧址','黎黄陂路8号',None,None),
 '52':('英文楚报馆旧址','胜利街99号',114.290389,30.586889)
}
def attach(places):
    assert {p['id'] for p in places}==set(ROWS)
    for site in places:
        k=site['id']
        title,address,lon,lat=ROWS[k]
        where=next(f for f in site['facts'] if f['kind']=='where')
        if k!='B':assert address in where['zh']
        schedule=LIST
        credit='维基百科 · 江岸区各级文物保护单位列表'
        if k=='49':credit+=' · 源泰洋行旧址条目（门牌冲突）'
        if k=='F':
            schedule=OSM
            credit='OpenStreetMap · OpenFreeMap 14/13393/6728 · 法国领事馆旧址院区'
        if k!='F':
            schedule+='#:~:text='+quote('源泰洋行旧址' if k=='49' else title)
        site['map']=dict(point=[lon,lat] if lon is not None else None,address=address,title=title,source=schedule,credit=credit,
                         disputed=k=='49',addressRef=where['ref'],checked='2026-12-19')

