import html,re,sys,codecs
def lat(e):
    return (e.object[e.start:e.end].decode('latin-1'), e.end)
codecs.register_error('lat', lat)
p=sys.argv[1]
s=open(p+'.html','rb').read().decode('utf-8','lat')
s=re.sub(r'<(script|style)[^>]*>.*?</\1>','',s,flags=re.S)
s=re.sub(r'<br ?/?>|</p>|</li>|</tr>|</dd>|</dt>|</h\d>|</td>','\n',s)
s=re.sub(r'<[^>]+>','',s)
s=html.unescape(s)
s=re.sub(r'\n\s*\n+','\n',s)
i=s.find('Partner sites'); s=s[:i] if i>0 else s
open(p+'.txt','w').write(s)
