import json,re,os,sys
W='/home/user/i18nwork/'; R='/home/user/ht-096/src/i18n/'
cls=json.load(open(W+'classes.json'))
names=[k for k,v in cls.items() if v=='name']
code=re.compile(r'[;=]|=>|\bconst\b|className|^card |^badge |\?\s*\'|\bfire\(d|requestPermissions|^\W*\{0\}\W*$')
done=[]
for lang in sys.argv[1:]:
    a=W+f'out/{lang}.json'; b=W+f'out2/{lang}.json'
    c=W+f'out3/{lang}.json'
    if not (os.path.exists(a) and os.path.exists(b)): continue
    d={k:k for k in names}
    for f in [x for x in (a,b,c) if os.path.exists(x)]:
        for k,v in json.load(open(f)).items():
            if code.search(k): continue
            if set(re.findall(r'\{\d\}',k))!=set(re.findall(r'\{\d\}',v)): print('PLACEHOLDER',lang,k); continue
            if f==c:  # captured numbers already carry their own trailing comma
                for n in re.findall(r'\{(\d)\} ',k): v=re.sub(r'\{%s\}[,，、;；]'%n,'{%s}'%n,v)
            d[k]=v
    d['Change']={'zh-CN':'涨跌','ja':'変動','ko':'변동','bg':'Промяна'}.get(lang,d.get('Change','Change'))
    json.dump(dict(sorted(d.items())),open(R+f'{lang}.json','w'),ensure_ascii=False,indent=1)
    open(R+f'{lang}.json','a').write('\n'); done.append((lang,len(d)))
print(done)
