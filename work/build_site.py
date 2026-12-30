# Build the public website version (Arial, noindex, solo by default) from the game source.
import os, re, shutil
S='/tmp/claude-0/s/387689702455/scratchpad'
src=open(S+'/fs/floor-shift.html').read()
src='\n'.join(l for l in src.split('\n') if not l.startswith('@font-face'))
a="  const SOLO = location.hash === '#solo';"
assert src.count(a)==1
src=src.replace(a,"  const SOLO = location.hash === '#solo' || (!location.hash && window.PUBLIC_SOLO);")
head='<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><script>window.PUBLIC_SOLO = true;</script>\n'
out=head+src.rstrip('\n')+'\n\n</html>\n'
site=S+'/site'
if os.path.isdir(site): shutil.rmtree(site)
shutil.copytree('/home/user/client-keeper/img', site+'/img')
open(site+'/index.html','w').write(out)
print('page', len(out)//1024, 'KB')
