from core import *
import subprocess,tempfile,functools
import desk, questions, evidence, locations08
from version23 import signature
BUILD = signature()
init('create table if not exists buildings(id text primary key,body text)')
url='https://www.wuhan.gov.cn/'
sources={
'B':['巴公房子复活记','2022-05-25',url+'sy/whyw/202205/t20220525_1976737.shtml','巴公房子历史背景'],
'F':['10月来洞庭街81号看展览、喝咖啡！原法国领事馆与周苍柏公馆旧址将对外开放','2026-09-30',url+'zjwh/whrw/202609/t20260930_2856266.shtml','原法国领事馆外貌及建成年份段'],
'P':['志愿者带着外地游客“走读”汉口老建筑','2023-04-30',url+'zjwh/whly/202304/t20230430_2194202.shtml','平和打包厂旧址段']}
def index():
    places=[]
    def place(id,cn,en,aliases,items):
        facts=[]
        for typ,z,e,ref in items:
            title,date,link,loc=sources[ref]
            facts.append(dict(kind=typ,zh=z,en=e,ref=ref,title=title,date=date,link=link,loc=loc,agency='武汉市人民政府门户网站',checked='2026-12-18',version='1'))
        places.append(dict(id=id,cn=cn,en=en,keys=[cn,en,*aliases.split('|')],facts=facts))
    place('B','巴公房子','Bagong House','巴公|巴宫房子|bagong|ba gong|banov',[
    ('start','巴公房子始建于1901年。','Work on Bagong House began in 1901.','B'),
    ('finish','巴公房子于1910年建成。','Bagong House was completed in 1910.','B'),
    ('owner','建造者是俄国茶商巴诺夫兄弟。','Two Russian tea merchants, the Banov brothers, built it.','B'),
    ('shape','这是一栋近代古典复兴式建筑，共四层，采用红砖和木材，平面呈三角形。沿街可看到拱券和立柱。','The four-storey Classical Revival building of brick and timber has a triangular plan, red bricks, arches and columns.','B'),
    ('use','这里曾是汉口的一座高等公寓楼。','It was an upscale apartment building in Hankou.','B'),
    ('where','在江岸区鄱阳街、洞庭街、兰陵路及黎黄陂路交会一带。','Near the junction of Poyang Street, Dongting Street, Lanling Road and Lihuangpi Road.','B')])
    place('F','原法国领事馆','Former French Consulate','法国领事馆|法国领馆|法领馆|french consulate|洞庭街81',[
    ('finish','原法国领事馆于1865年建成。','The former French Consulate was completed in 1865.','F'),
    ('where','旧址在洞庭街81号院内。','It is inside the compound at 81 Dongting Street.','F'),
    ('shape','留意这座两层建筑的圆拱门窗。','Look for the arched doors and windows of this two-storey building.','F')])
    for row in [
    '40 平和打包厂旧址 Pinghe_Packing_Plant 平和打包|平和厂|pinghe 1905 青岛路10至12号 10–12_Qingdao_Road',
    '41 亚细亚火油公司汉口分公司旧址 Asiatic_Petroleum_Hankou_Branch 亚细亚|火油公司|asiatic_petroleum 1924 天津路1号 1_Tianjin_Road',
    '42 东方汇理银行汉口支行旧址 Banque_de_l’Indochine_Hankou 东方汇理|indochine|indochina_bank 1901 沿江大道171号 171_Yanjiang_Avenue',
    '43 立兴洋行汉口分行旧址 Lixing_Trading_House 立兴|lixing 1901 沿江大道183号 183_Yanjiang_Avenue',
    '44 保安洋行旧址 Baoan_Trading_House 保安洋行|baoan 1914 青岛路8号 8_Qingdao_Road',
    '47 汉口国民政府外交部旧址 Hankou_Foreign_Ministry 外交部|foreign_ministry 1905 一元路5号 5_Yiyuan_Road',
    '49 汉口俄租界巡捕房旧址 Russian_Concession_Police_Station 巡捕房|俄租界警察局|russian_police 1902 黎黄陂路8号 8_Lihuangpi_Road',
    '52 英文楚报馆旧址 English_Chu_Newspaper 楚报馆|楚报|chu_newspaper|chu_pao 1924 胜利街99号 99_Shengli_Street']:
        k,cn,en,key,year,street,addr=row.split()
        en,key,addr=[s.replace('_',' ') for s in [en,key,addr]]
        pg=6 if int(k)<=42 else 7
        sources[k]=['市人民政府关于公布第五批市级文物保护单位的通知 · 武政〔2011〕23号','2011-03-21',url+'zwgk/xxgk/zfgb/202306/P020230627599373630990.pdf#page='+str(pg),f'附件第四类 · 印刷页{pg-1} · 总号{k}']
        facts=[('where',cn+'的文保登记地址是江岸区'+street+'。',en+' is listed at '+addr+', Jiang’an District.',k),('year',f'名录年代栏标注{year}年，未区分开工和竣工。',f'The register lists {year}. It does not specify whether that was the start or completion date.',k),('protect','列入2011年公布的武汉市第五批市级文物保护单位名单。','This site appears in the fifth municipal heritage list published by Wuhan in 2011.',k)]
        if k=='40':facts.insert(0,('use','英国商人曾在汉口经营棉花打包厂。走读活动中，讲解员在这里介绍了这段工业往事。','During a heritage walk here, a guide described how British merchants ran a cotton packing plant in Hankou.','P'))
        place(k,cn,en,key,facts)
    evidence.enrich(places,sources)
    locations08.attach(places)
    with db(True) as c:c.executemany('insert or replace into buildings values(?,?)',[(x['id'],pack(x)) for x in places])
index()
desk.setup()
def catalog():
    with db() as c:return {r[0]:unpack(r[1]) for r in c.execute('select * from buildings order by rowid')}
def ask(a):return questions.ask(a,catalog())

@functools.lru_cache(maxsize=10)
def speak(s,lang):
    with tempfile.TemporaryDirectory(dir=ROOT) as d:
        target=Path(d)/'speech.wav'
        subprocess.run([os.environ['WINDIR']+r'\System32\WindowsPowerShell\v1.0\powershell.exe','-NoProfile','-File','voice.ps1',str(target),'zh-CN' if lang=='zh' else 'en-US'],input=base64.b64encode(s.encode())+b'\n',timeout=20,check=True,creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
        return target.read_bytes()
def api(path,a,sid,post):
    if path=='/health':return {'project':23,'revision':BUILD}
    if path=='/streets08.json':return file(Path('streets08.json').read_bytes(),'application/json')
    if path=='/locations':
        rows=[['建筑','政府资料地址','地址原文','地址定位','参考经度 WGS84','参考纬度 WGS84','参考点来源','点位链接','使用限制']]
        for place in catalog().values():
            m=place['map']
            f=next(f for f in place['facts'] if f['kind']=='where')
            note='门牌冲突，不落点、不测距' if m['disputed'] else '仅供街区参考，入口未实测'
            rows.append([place['cn'],m['address'],f['link'],f['loc'],*(m['point'] or ['','']),m['credit'],m['source'],note])
        return file(csvdata(rows),'text/csv','江岸建筑位置依据.csv')
    if path=='/sites':return list(catalog().values())
    if path=='/sources':
        rows=[['建筑','译名','类型','中文','English','编号','资料','日期','原文','定位','发布方','核验日','版次','事实编号']]
        for x in catalog().values():
            for f in x['facts']:rows.append([x['cn'],x['en'],*[f[col] for col in ('kind','zh','en','ref','title','date','link','loc','agency','checked','version','code')]])
        return file(csvdata(rows),'text/csv','江岸逐条出处.csv')
    require(post)
    if path in desk.ACTIONS:return desk.dispatch(path,a,sid,catalog() if path=='/submit' else None)
    require(path in ('/ask','/voice'))
    q=a.get('q')
    require(isinstance(q,str) and q.strip(),'请输入问题，或选择下方快捷提问。')
    require(len(q)<=200 and '\0' not in q,'问题请控制在200字内，并删除无效字符。')
    result=ask(a)
    if path=='/voice':
        require(result['rows'],'仅朗读有出处的答案')
        try:return file(speak(result['speech'],result['lang']),'audio/wav')
        except (OSError,subprocess.SubprocessError):raise ValueError('系统语音不可用，请检查语言包后重试。')
    return result
if __name__=='__main__':serve(api)

