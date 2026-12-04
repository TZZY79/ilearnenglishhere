# Builds assets/ileh-tz.json: IANA time zone -> [lat, lon] (from the system zone.tab)
import json,re
def c(s):
    m=re.match(r'([+-])(\d{2})(\d{2})(\d{2})?([+-])(\d{3})(\d{2})(\d{2})?$',s)
    a,d,mi,se,b,D,MI,SE=m.groups()
    lat=(int(d)+int(mi)/60+int(se or 0)/3600)*(1 if a=='+' else -1)
    lon=(int(D)+int(MI)/60+int(SE or 0)/3600)*(1 if b=='+' else -1)
    return [round(lat,1),round(lon,1)]
out={}
for line in open('/usr/share/zoneinfo/zone.tab'):
    if line.startswith('#'):continue
    p=line.rstrip('\n').split('\t')
    out[p[2]]=c(p[1])
alias={'Asia/Calcutta':'Asia/Kolkata','Asia/Saigon':'Asia/Ho_Chi_Minh','Asia/Rangoon':'Asia/Yangon','Asia/Katmandu':'Asia/Kathmandu','Europe/Kiev':'Europe/Kyiv','America/Buenos_Aires':'America/Argentina/Buenos_Aires','Africa/Asmera':'Africa/Asmara','Asia/Dacca':'Asia/Dhaka','Atlantic/Faeroe':'Atlantic/Faroe','Pacific/Truk':'Pacific/Chuuk','Asia/Ulan_Bator':'Asia/Ulaanbaatar'}
for k,v in alias.items():
    if v in out: out[k]=out[v]
json.dump(out,open('assets/ileh-tz.json','w'),separators=(',',':'))
print(len(out))
