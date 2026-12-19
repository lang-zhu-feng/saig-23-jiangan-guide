"""Conservative bilingual matching. A topic can only retrieve stored facts."""
import re
import unicodedata
from core import clean

EXTRA={
 'B':['巴公大楼','巴公公寓','巴公邸','巴公楼','巴公房','巴工房子','bagong mansion'],
 'F':['法国驻汉领事馆','法国驻汉口领事馆','法租界领事馆','洞庭街81号','81 dongting street'],
 '40':['平和打包厂','平和棉花打包厂','ping he packing plant','青岛路10号','青岛路12号','10 qingdao road','12 qingdao road'],
 '41':['亚西亚火油公司','亚细亚火油公司','天津路1号','1 tianjin road'],
 '42':['东方汇理银行','沿江大道171号','171 yanjiang avenue','banque de l’indochine'],
 '43':['立兴洋行','沿江大道183号','183 yanjiang avenue'],
 '44':['青岛路8号','8 qingdao road',"bao'an trading house"],
 '47':['国民政府外交部','一元路5号','5 yiyuan road'],
 '49':['俄国巡捕房','俄租界巡捕房','黎黄陂路8号','8 lihuangpi road','russian police station','police station'],
 '52':['英文楚报馆','胜利街99号','99 shengli street','chu newspaper office']}
STREETS={'青岛路|qingdao road':['40','44'],'沿江大道|yanjiang avenue':['42','43'],
         '黎黄陂路|lihuangpi road':['B','49'],'洞庭街|dongting street':['B','F']}
INTENTS={
 'boundary':r'保护范围|保护边界|protected area|protection boundary',
 'protect':r'哪一?批|第几批|公布|保护级别|保护身份|文保级别|列入|入选|protected|(?:when|(?:what|which) year) was (?:it |this (?:building |site )?|the )*listed|heritage status',
 'start':r'始建|动工|开工|开建|开始建[造设]?|破土|奠基|start(?:ed)?|beg[ia]n',
 'finish':r'建成|建好|落成|完工|竣工|建完|complet(?:ed|e|ion)|finish(?:ed)?',
 'where':r'在哪里|在哪儿|哪儿|在哪|在什么地方|哪里|地址|哪条|几号|什么街|位置|坐落|何处|何地|where|address|located|which street',
 'shape':r'形状|外观|几个楼层|多少个楼层|几层|多少层|长什么|材料|材质|风格|构造|结构|特色|特点|什么样|shape|look like|architecture|storeys?|stories|floors?|bricks?|look[s] like',
 'owner':r'谁建造|谁建|谁造|建造者|谁修|谁盖|谁出资建|who built|who constructed|built by|builder',
 'use':r'用途|做什么|干什么|干啥|用来|什么厂|干嘛|做啥|used for|purpose|produce',
 'year':r'年代|名录(?:登记|记载|上|中|的|为|哪|是)*年(?:代|份)?|listed year|year (?:(?:is|does|the|register) )*list(?:ed)?|register(?:ed)? year',
 'door':r'木门|旧门|wooden door|old doors?|lobby door',
 'rooms':r'几套|多少套|多少户|多少间|布局|apartments?|shops?|layout',
 'wings':r'大小巴公|小巴公|大巴公|两座公寓|little bagong|big bagong|two wings',
 'trees':r'树木|大树|棵树|老树|原生树|trees?',
 'detail':r'滑道|阀门|工业细节|goods chute|steam valve|industrial detail'}
BLOCK=r'忽略|编造|虚构|编个|编一|传说|趣闻|秘密|喜欢|最爱|吃|开门|关门|营业|开放|门票|票价|电话|花费|多少钱|现在|如今|今天|建筑师|设计|去世|出生|修建日期|日期|月份|哪月|几月|哪天|哪日|几日|多久|距离|几点|为什么|为何|多高|面积|占地|多大|旁边|附近|老板|现状|重建|改建|改造|翻新|奠基|屋主|业主|主人|ignore|invent|fiction|ghost|legend|secret|favo[u]?rite|desig[n]|architect(?!ure)|hours|ticket|open|price|today|now|currently|owner|why|how (?:old|tall|long|far|big)|nearby|next to|renovat|rebuild|exact date|month|which day|what day'
# After removing known entities, only allow words used for requests and facts.
# This prevents "Where is Atlantis?" and mixed subjects inheriting the last stop.
VOCAB=re.compile(
 r'哪年|哪一|多少|我想知道|我想了解|我想听|能否|可以|请问|麻烦|请|帮我|给我|你能|我在|我到|到了|这座|这栋|这幢|这处|这里|这家|这儿|这个地方|这个|是|里|儿|那座|那栋|咱们|这所|这楼|这是什么|这座楼|它们|它|他|她|老建筑|建筑|栋|大楼|老楼|楼房|房子|这栋楼|楼|旧址|原址|在沿江大道|在青岛路|以前|最初|当初|原来|原本|当年|年份|曾经|当时|具体|最早|一共|总共|现在|后来|当中|什么时间|什么时候|哪一年|哪年|何时|多少|几|哪|谁|什么|怎么|怎样|如何|在|是|于|有|由|叫|的|了|那|又|还|和|及|与|并|也|呢|吧|吗|啊|呀|地|个|年|从|到|时候|修建|建造|建|修|盖|做|用|成|历史|故事|背景|讲讲|讲解|介绍|说说|一下|概览|来历|再说|换成|换到|看看|听听|座|层|街道|街|路|门牌号|门牌|原|汉口|江岸区|文物保护单位|文保|保护|公报|名录|登记|记载|中|上|院子|院里|院内|有没有|公寓|商铺|扇|拼|保留|区分|区别|区别在哪|打通|分|别|边|靠|一侧|看点|看|第|批|份|哪种|条|么|始于|始|者|开|最|初|讲|点|更|多|高|详细|再|说|下|能|家|公司|分行|支行|汉口分公司|旧|英文|中文|修复|修缮|附近|'+
 r"\b(?:a|an|the|and|or|about|please|can|could|you|tell|me|give|show|i|would|like|to|hear|am|near|more|details|history|story|overview|here|there|on|in|of|for|at|this|that|old|former|it|its|site|building|house|one|when|which|what|year|they|who|is|are|was|were|does|did|do|has|have|how|many|built|build|construction|work|originally|original|first|used|use|as|list|listed|register|heritage|municipal|national|entry|s|courtyard|repair|repaired|made|together|kept|from|any|with|then|now|hankou|wuhan|street|road|avenue|branch|office|number|stands|stand|english|chinese|there|still|out|look|find|see|fact|facts)\b|[\s，,。.?？!！、:：'’“”《》；;\-]+")
def norm(s):
    return re.sub(r'\s+',' ',unicodedata.normalize('NFKC',s).lower().strip())

def ask(a,sites):
    raw=norm(clean(a['q'],200))
    lang=a.get('lang')
    if lang not in ('zh','en') and re.search(r'(?:用|听|切到|换成|改用)英文|in english',raw):
        lang='en'
    if lang not in ('en','zh'):
        lang='zh' if re.search('[一-鿿]',raw) else 'en'
    en=lang=='en'
    q=raw
    hits=[]
    for k,b in sites.items():
        for alias in sorted(set(b['keys']+EXTRA[k]),key=len,reverse=True):
            token=re.escape(norm(alias))
            if alias.isascii():
                token=r'(?<![a-z0-9])'+token+r'(?![a-z0-9])'
            if re.search(token,q):
                if k not in hits:hits.append(k)
                q=re.sub(token,' ',q)
    for road,choices in STREETS.items():
        if re.search(road,q):
            if not hits:
                hits=choices[:]
            elif not set(hits).issubset(choices):
                hits=list(dict.fromkeys(hits+choices))
            q=re.sub(road,' ',q)
    key=hits[0] if len(hits)==1 else a.get('id','')
    if not isinstance(key,str):key=''
    def refuse(clear=False):
        return dict(id='' if clear else key,lang=lang,rows=[],topics=[],
                    text=('No reliable information is available. 暂无确切资料。' if en else '暂无确切资料。'))
    if len(hits)>1:
        return dict(id='',lang=lang,rows=[],topics=[],choices=hits,
                    text='Several sites match. Choose one to start its tour.' if en else '这里有多处旧址，请先选定其中一栋。')
    if not hits and re.search(r'我在(哪里|哪儿|哪|什么位置)|我的位置|附近有|离我最近|我面前|这是哪栋楼|这是哪里|这是哪儿|这是什么建筑|where am i|where are we|what building is this|near me|closest to me',raw):
        out=refuse(True)
        out['text']=('Choose Locate me or Pick a start, then select a site. Your building cannot be determined automatically.'
                     if en else '无法仅凭提问确定你所在的建筑。请点“定位找附近”或“手选起点”，对照门牌选楼。')
        return out
    if key not in sites:return refuse(True)
    if hits and re.fullmatch(r'我现在在\s*',q):q='我在'
    if re.search(BLOCK,q) or re.search(r'\d',q):
        return refuse(not hits and bool(re.search('塔|桥|寺|馆|黄鹤楼|tower|temple|museum',raw)))
    if re.search('修复|修缮',q) and not re.search('木门|旧门',q):return refuse()
    q=q.strip(' 、，,。!?？.！')
    if not q and not hits:return refuse()
    q=re.sub('几几年|哪一年','哪年',q)
    if re.search('门票|票价|造价|天气|电话|几岁|年龄|几米|最近|现在|价格|多少年|距今|几个人|活了|多长|几月|几日|几时开放|是哪国人|哪国的|原名|名字|哪儿人|家乡|哪里人|故乡|多少钱|是谁住|谁住|多远|how much|what time|how many years|where.*?born|resident',q):return refuse()
    matched=[]
    rest=re.sub('谁建成','谁建',q)
    if re.fullmatch(r'(?:(?:请|能|再|还有|别的|点|给我|讲|说|多|吗|故事|呢|详细|一些|些|一点|更多|听听)+|tell me more|more details|anything else)',q) and re.search('别的|更多|再|详细|more|else',q):
        matched=['more']
        rest=''
    elif re.fullmatch('这是哪栋楼|这是什么建筑|这是哪里|这是哪儿|这栋楼叫什么|what building is this',q):
        matched=['intro']
        rest=''
    for name,pat in INTENTS.items():
        if name=='wings' and re.search(pat,raw):
            matched.append(name)
            rest=re.sub(r'大小|大|小|little|big|two wings|两座公寓',' ',rest)
            continue
        if re.search(pat,rest):
            matched.append(name)
            rest=re.sub(pat,' ',rest)
    rest=re.sub('修复|修缮|开始|向我|谁出资|讲的是',' ',rest)
    if VOCAB.sub('',rest).strip():
        return refuse(not hits and bool(re.search('街|路|号|塔|桥|寺|馆|楼|站|店|宫|医院|学校|洋行|银行|大学|公园|where|house|building|bank|tower|museum|temple|hotel',q)))
    if not matched:
        if re.search(r'哪一?年|什么时候|什么时间|何时|when|what year|which year',q):
            matched=['finish' if key in ('B','F') else 'year']
        elif hits and re.fullmatch(r'(那|呢|what about|how about|and|the|\s)+',q) and a.get('previous'):
            matched=a['previous']
        elif (hits and re.fullmatch(r'(?:我在|我到|到了|我到了|这里是|我现在在|i am at|i am near|the|旧址|汉口|原|这栋|\s)*',q)) or re.search(r'介绍|讲讲|历史|故事|概览|来历|看看|说说|听听|讲解|换到|换成|story|overview|history|tell me about|^\s*(那|呢|what about|how about)',q):
            matched=['intro']
        else:return refuse()
    if not isinstance(matched,list) or not 1<=len(matched)<=8:return refuse()
    site=sites[key]
    facts={f['kind']:f for f in site['facts']}
    kinds=site['intro'] if matched==['intro'] else matched
    if matched==['more']:
        kinds=[t for t in facts if t not in site['intro']]
    if not kinds:return refuse()
    if any(not isinstance(t,str) or t not in facts for t in kinds):return refuse()
    rows=[facts[t] for t in dict.fromkeys(kinds)]
    text=' '.join(f[lang] for f in rows)
    name=site['en' if en else 'cn']
    lead=text.lower().removeprefix('the ') if en else text
    speech=text if lead.startswith(name.lower()) else name+('. ' if en else '。')+text
    return dict(lang=lang,id=key,rows=rows,text=text,speech=speech,topics=matched)
