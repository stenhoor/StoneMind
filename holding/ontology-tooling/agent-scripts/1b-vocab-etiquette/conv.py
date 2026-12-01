import sys,re,html,os
for f in sys.argv[1:]:
    o=f[:-5]+'.txt'
    if os.path.exists(o): continue
    t=open(f,'rb').read().decode('cp1252',errors='replace')
    t=re.sub(r'<script.*?</script>|<style.*?</style>','',t,flags=re.S)
    t=re.sub(r'<br ?/?>|</p>|</li>|<li>|</tr>|</h\d>','\n',t)
    t=re.sub(r'<[^>]+>','',t)
    t=html.unescape(t)
    t=re.sub(r'\n\s*\n+','\n',t)
    i=t.find('RecentChanges ·'); t=t[:i] if i>0 else t
    open(o,'w').write(t)
