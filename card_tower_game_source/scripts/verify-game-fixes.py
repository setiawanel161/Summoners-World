import json, copy, re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE = 'http://localhost:3000'
fixture = json.loads(Path('.regression-fixture.json').read_text())
with sync_playwright() as p:
    browser = p.chromium.connect_over_cdp('http://localhost:9222')
    context = browser.contexts[0]
    page = context.pages[0]
    page.goto(BASE + '/game')
    if '/login' in page.url:
        seed = Path('scripts/seed.ts').read_text()
        page.get_by_placeholder('Email', exact=True).fill(re.search(r"const testEmail = '([^']+)'", seed)[1])
        page.get_by_placeholder('Kata Sandi', exact=True).fill(re.search(r"bcrypt.hash\('([^']+)'", seed)[1])
        page.get_by_role('button', name='Masuk', exact=True).click()
        page.wait_for_url('**/game')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    def post(payload, endpoint='campaign'):
        return context.request.post(f'{BASE}/api/game/{endpoint}', data=payload)
    # Real clicks, repeated with a deliberately slow player-action response.
    for attempt in range(3):
        page.goto(BASE + '/game/campaign')
        page.get_by_role('button', name='Mulai Pertarungan').click()
        expect(page.get_by_role('button', name='Akhiri Giliran')).to_be_visible()
        skills = page.get_by_role('button', name='Skill (3)')
        for button in skills.all(): expect(button).to_be_disabled()
        page.get_by_label('Sasaran Rok', exact=True).select_option('1')
        page.evaluate('''() => {
          const original = window.fetch;
          window.fetch = async (...args) => {
            const res = await original(...args);
            if (String(args[1]?.body).includes('playerAction')) await new Promise(resolve => setTimeout(resolve, 800));
            return res;
          };
        }''')
        with page.expect_response('**/api/game/campaign') as hit_response:
            page.get_by_test_id('hero-0').get_by_role('button', name='Serang', exact=True).click()
        expect(page.get_by_role('button', name='Akhiri Giliran')).to_be_disabled()
        for b in page.get_by_role('button', name='Serang', exact=True).all(): expect(b).to_be_disabled()
        hit = hit_response.value.json()['battleState']
        assert hit['teamB'][1]['hp'] == hit['teamB'][1]['maxHp'] - hit['teamA'][0]['atk']
        assert hit['teamB'][0]['hp'] == hit['teamB'][0]['maxHp']
        expect(page.get_by_test_id('hero-0')).to_contain_text('Sudah bertindak')
        expect(page.get_by_test_id('hero-1').get_by_role('button', name='Skill (3)')).to_be_enabled()
        with page.expect_response('**/api/game/campaign') as defend_response:
            page.get_by_test_id('hero-1').get_by_role('button', name='Bertahan', exact=True).click()
        defended = defend_response.value.json()['battleState']
        expect(page.get_by_test_id('hero-1')).to_contain_text('Bertahan — damage serangan berkurang 50%')
        with page.expect_response('**/api/game/campaign') as enemy_response:
            page.get_by_role('button', name='Akhiri Giliran').click()
        enemy = enemy_response.value.json()['battleState']
        expect(page.locator('body')).to_contain_text('Giliran 2')
        assert sum(c['hp'] for c in enemy['teamA']) < sum(c['hp'] for c in defended['teamA'])
        assert any('Prajurit' in line for line in enemy['log'])
        assert any('Pengawal' in line for line in enemy['log'])
        assert enemy['actedA'] == []
        with page.expect_response('**/api/game/campaign') as next_response:
            page.get_by_role('button', name='Akhiri Giliran').click()
        expect(page.locator('body')).to_contain_text('Giliran 3')
        assert next_response.value.json()['battleState']['turn'] == 3
        print(f'LULUS UI campaign {attempt + 1}: energi, target pilihan, bertahan, penguncian aksi lambat, dua giliran musuh.')
    # Execute boundary cases through the actual campaign endpoint; never claim rewards.
    initial = post({'action': 'start'}).json()['battleState']
    def act(state, index, action, target=None):
        payload = {'action': 'playerAction', 'battleState': state, 'cardIndex': index, 'actionType': action}
        if target is not None: payload['targetIndex'] = target
        return post(payload)
    assert act(initial, 0, 'skill').status == 400
    s = copy.deepcopy(initial)
    back = copy.deepcopy(s['teamB'][0]); back.update(id='regression-back', position='back')
    s['teamB'].append(back)
    assert act(s, 1, 'attack', 2).status == 400
    s['teamB'][0].update(alive=False, hp=0)
    assert act(s, 1, 'attack', 2).status == 400
    s['teamB'][1].update(alive=False, hp=0)
    unlocked = act(s, 1, 'attack', 2)
    assert unlocked.status == 200 and unlocked.json()['battleState']['teamB'][2]['hp'] < back['hp']
    s = copy.deepcopy(initial); s['teamB'].append(back); s['teamA'][0]['templateId'] = 'lyra'
    assert act(s, 0, 'attack', 2).json()['battleState']['teamB'][2]['hp'] < back['hp']
    s['teamA'][0]['templateId'] = 'nyx'; s['energyA'] = 10; s['teamB'][2]['hp'] = 1
    assert not act(s, 0, 'skill').json()['battleState']['teamB'][2]['alive']
    one = copy.deepcopy(initial); one['teamA'] = [one['teamA'][1]]; one['teamB'] = [one['teamB'][0]]
    attack = act(one, 0, 'attack', 0).json()['battleState']
    defend = act(one, 0, 'defend').json()['battleState']
    after_attack = post({'action':'endPlayerTurn','battleState':attack}).json()['battleState']
    after_defend = post({'action':'endPlayerTurn','battleState':defend}).json()['battleState']
    full = one['teamA'][0]['hp'] - after_attack['teamA'][0]['hp']
    half = one['teamA'][0]['hp'] - after_defend['teamA'][0]['hp']
    assert full == 60 and half == 30
    print(f'LULUS API: energi kurang ditolak; belakang terkunci/terbuka; pasif/skill khusus; damage Serang {full}, Bertahan {half}.')
    # Synthesis error path: a non-JSON server failure must never leave a spinner stuck.
    page.goto(BASE + '/game/synthesis')
    page.locator('select').select_option(fixture['ids'][0])
    page.locator('label').filter(has_text='Zephyr').last.locator('input').check()
    page.get_by_role('button', name='Sintesis (1 korban)', exact=True).click()
    page.route('**/api/game/synthesis', lambda route: route.fulfill(status=500, content_type='text/plain', body='Test failure'))
    page.get_by_role('button', name='YA, KORBANKAN').click()
    expect(page.get_by_role('status')).to_contain_text('Respons sintesis tidak valid')
    expect(page.get_by_role('button', name='Memproses...')).to_have_count(0)
    page.unroute('**/api/game/synthesis')
    print('LULUS UI sintesis: respons gagal bukan JSON menampilkan pesan, tombol pulih.')
    page.get_by_role('button', name='Sintesis (1 korban)', exact=True).click()
    with page.expect_response('**/api/game/synthesis') as synthesis_response:
        page.get_by_role('button', name='YA, KORBANKAN').click()
    result = synthesis_response.value.json()
    assert synthesis_response.value.status == 200, result
    assert result['newLevel'] == 2 and result['hpGain'] == 10 and result['atkGain'] == 3 and result['spdGain'] == 1
    expect(page.get_by_role('status')).to_contain_text('Sintesis berhasil! Zephyr: Level 1 → 2. HP +10, ATK +3, SPD +1.')
    expect(page.get_by_role('button', name='Memproses...')).to_have_count(0)
    cards = context.request.get(BASE + '/api/game/cards').json()
    main = next(c for c in cards if c['id'] == fixture['ids'][0])
    assert main['level'] == 2 and main['bonusHp'] == 10 and main['bonusAtk'] == 3 and main['bonusSpd'] == 1
    assert not any(c['id'] == fixture['ids'][1] for c in cards)
    replay = post({'mainCardId':fixture['ids'][0], 'sacrificeCardIds':[fixture['ids'][1]]}, 'synthesis')
    assert replay.status == 400
    again = context.request.get(BASE + '/api/game/cards').json()
    assert next(c for c in again if c['id'] == fixture['ids'][0])['level'] == 2
    print('LULUS sintesis nyata: level/stat tersimpan, korban hilang dari koleksi, hasil terlihat, pengulangan tidak memberi bonus kedua.')
    assert not errors, errors
    print('LULUS: tidak ada uncaught browser error pada pengujian perbaikan.')
