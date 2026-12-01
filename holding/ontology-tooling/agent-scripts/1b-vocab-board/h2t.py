import html,re,sys
for p in sys.argv[1:]:
    s=open(p+'.html',encoding='latin-1').read()
    s=re.sub(r'<(script|style)[^>]*>.*?</\1>','',s,flags=re.S)
    s=re.sub(r'<br\s*/?>|</(p|li|tr|div|h\d|dd|dt)>','\n',s)
    s=re.sub(r'<td[^>]*>',' | ',s)
    s=re.sub(r'<[^>]+>','',s)
    open(p+'.txt','w').write(html.unescape(s))
