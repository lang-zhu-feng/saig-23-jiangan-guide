"""Each locator is shared by answers, review tasks and the export."""
B = {'start':'巴公房子历史背景 · 第1段 · 始建','finish':'巴公房子历史背景 · 第1段 · 建成',
     'owner':'巴公房子历史背景 · 第1段 · 建造者','shape':'巴公房子历史背景 · 第2段 · 外观与结构',
     'use':'巴公房子历史背景 · 第2段 · 公寓楼','where':'巴公房子历史背景 · 第1段 · 街道交会处',
     'door':'利用原构件 · 大厅木门的修复','rooms':'还原内部空间 · 建成之初的公寓及商铺',
     'wings':'还原内部空间 · 大、小巴公之间的通道'}
F = {'where':'首段 · 洞庭街81号院','finish':'“据了解”段 · 建成年份',
     'shape':'记者步入院子段 · 层数与外墙','trees':'“树”段 · 院内保留的原生树木',
     'protect':'“据了解”段 · 两组建筑保护身份'}
BOUNDARIES = {
    '42':('2','沿江大道171号的银行旧址，保护范围从外墙向东南延伸10米，到沿江大道西侧的规划道路红线。','At 171 Yanjiang Avenue, the protected area extends ten metres southeast to the planned western boundary of the avenue.'),
    '43':('3','立兴洋行的保护范围从外墙往西南延伸5米，到围墙为止。','The protected area extends five metres southwest from the facade to the boundary wall.'),
    '44':('4','保安洋行的保护范围从外墙往西南延伸3米，到青岛路北侧的规划道路红线。','The protected area extends three metres southwest from the facade to the planned northern boundary of Qingdao Road.'),
    '49':('8','巡捕房的保护范围从外墙往西南延伸至黎黄陂路北侧的规划道路红线。','The protected area extends southwest from the facade to the planned northern boundary of Lihuangpi Road.')
}

def enrich(places, sources):
    def add(kind, zh, en, ref):
        title, date, link, loc = sources[ref]
        site['facts'].append(dict(kind=kind,zh=zh,en=en,ref=ref,title=title,date=date,
                                  link=link,loc=loc,agency='武汉市人民政府门户网站'))
    for site in places:
        k=site['id']
        if k=='B':
            add('door','大厅里有一扇木门，是修缮时从三扇旧门上挑出完好的构件，重新拼成的。','One lobby door was repaired with surviving parts from three old doors.','B')
            add('rooms','最初的布局有29套公寓、5套商铺，还有少量单间。','The original layout included 29 apartments, five shops and a few single rooms.','B')
            add('wings','靠黎黄陂路的一侧叫小巴公，靠兰陵路的一侧叫大巴公。两边原有隔断，修缮时才打通。','Little Bagong faces Lihuangpi Road and Big Bagong faces Lanling Road. A partition once separated the two parts. Renovation opened a passage between them.','B')
        if k=='F':
            add('trees','院里保留了70多棵原生树。更新时，连步行路线也顺着树木的位置安排。','More than 70 existing trees were kept in the courtyard. Even the paths were planned around them.','F')
            add('protect','据2026年的报道，这里是武汉市二级优秀历史建筑，也是区级不可移动文物。','The 2026 report describes a Grade II historic building in Wuhan and an immovable cultural relic at district level.','F')
        if k=='40':
            add('detail','在一次走读中，游客注意到了货物滑道，书店艺术馆里的蒸汽阀门也引起了他们的好奇。','During a guided walk, visitors noticed a goods chute and a steam valve in the bookstore gallery.','P')
        if k in BOUNDARIES:
            n,z,e=BOUNDARIES[k]
            ref='R'+n
            sources[ref]=['市人民政府关于公布部分市级文物保护单位保护范围和建设控制地带的通知 · 武政〔2019〕9号',
                          '2019-03-20','https://www.wuhan.gov.cn/zwgk/xxgk/zfwj/szfwj/202003/t20200316_973960.shtml',
                          f'部分市级文物保护单位 · 第{n}项 · 保护范围（'+('东方汇理银行汉口分行旧址，沿江大道171号' if k=='42' else site['cn'])+'）']
            add('boundary','按2019年通知，'+z,'The 2019 notice describes the boundary. '+e,ref)
        for f in site['facts']:
            f.update(checked='2026-12-19',version='2')
            if k in ('B','F'):
                f['loc']=(B if k=='B' else F)[f['kind']]
            elif f['ref'].isdigit():
                f['loc']+=' · '+{'where':'地址栏','year':'年代栏','protect':'名单标题及通知正文（印刷页3）'}[f['kind']]
            f['code']=k+'-'+f['kind']
            if f['kind']=='where':
                site['address']=f['zh'].split('江岸区')[-1].replace('旧址在','').strip('。')
        site['intro']={'B':['shape','owner','start','finish','door'],
                       'F':['where','finish','shape','trees'],
                       '40':['where','use','detail','year']}.get(k,[f['kind'] for f in site['facts']])
