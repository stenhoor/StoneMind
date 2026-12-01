import sys,html,re
for f in sys.argv[1:]:
  t=open(f,encoding='latin-1').read()
  t=re.sub(r'(?s)<script.*?</script>|<style.*?</style>','',t)
  t=re.sub(r'<br\s*/?>|</p>|</li>|</tr>|</dd>|</dt>|</h\d>','\n',t)
  t=re.sub(r'</td>|</th>',' | ',t)
  t=re.sub(r'<[^>]+>','',t)
  t=html.unescape(t)
  t=re.sub(r'\n\s*\n+','\n',t)
  open(f[:-5]+'.txt','w').write(t)
