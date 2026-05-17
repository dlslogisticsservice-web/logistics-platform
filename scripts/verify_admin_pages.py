import json
import urllib.request
import http.cookiejar

cj = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))

login_url = 'http://127.0.0.1:3000/api/auth/login'
login_data = json.dumps({'email': 'admin@test.com', 'password': 'admin123'}).encode('utf-8')
req = urllib.request.Request(login_url, data=login_data, headers={'Content-Type': 'application/json'}, method='POST')
with opener.open(req, timeout=15) as r:
    print('LOGIN', r.status)
    print('LOGIN BODY', r.read(200).decode('utf-8', errors='replace'))
    print('COOKIE COUNT', len(list(cj)))
    for cookie in cj:
        print('COOKIE', cookie.name, cookie.value, cookie.path, cookie.domain)

urls = ['/admin/orders', '/admin/warehouse', '/admin/tracking', '/admin/merchants']
for path in urls:
    url = 'http://127.0.0.1:3000' + path
    try:
        with opener.open(url, timeout=15) as r:
            body = r.read(4000).decode('utf-8', errors='replace')
            print('PAGE', path, 'STATUS', r.status, 'URL', r.geturl(), 'LENGTH', len(body))
            print('CONTAINS QA', 'QA' in body, 'CONTAINS STABILIZATION', 'Stabilization' in body, 'CONTAINS RECOVERY', 'Recovery' in body, 'CONTAINS TEST', 'TEST' in body or 'Test' in body)
            print('SNIPPET', body[:400].replace('\n',' '))
    except urllib.error.HTTPError as e:
        print('PAGE', path, 'ERROR', e.code, e.reason)
        print(e.read(400).decode('utf-8', errors='replace'))
    except Exception as e:
        print('PAGE', path, 'EXC', type(e).__name__, e)
