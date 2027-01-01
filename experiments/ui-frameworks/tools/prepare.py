#!/usr/bin/env python3
"""Builds the folder of one run: prepare.py <kind> <target>. Kinds: control, no-tests, no-setup, neither"""
import json, os, re, shutil, subprocess, sys
kind, target = sys.argv[1], sys.argv[2]
assert kind in ('control', 'no-tests', 'no-setup', 'neither')
TESTS = kind in ('control', 'no-setup')
SETUP = kind in ('control', 'no-tests')
assert not os.path.exists(target), target
os.makedirs(target)
subprocess.run(f'git -C /workspace archive 6488dad | tar -x -C {target}', shell=True, check=True)
os.chdir(target)

def rm(*paths):
    for p in paths:
        shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
def edit(path, *pairs):
    s = open(path).read()
    for old, new in pairs:
        assert s.count(old) == 1, (path, s.count(old), old)
        s = s.replace(old, new)
    open(path, 'w').write(s)
def cut(path, start, end):
    """Removes from start up to end, without end"""
    s = open(path).read()
    assert s.count(start) == 1, (path, start)
    a = s.index(start); b = s.index(end, a + len(start))
    open(path, 'w').write(s[:a] + s[b:])

if not SETUP:
    rm('AGENTS.md', '.claude', '.playwright', 'scripts/verify-hook.ts', 'scripts/notify.sh', 'tests/verify-hook.test.ts')
    edit('tsconfig.node.json', (', ".claude/*.ts"', ''))
    edit('.gitignore', ('.claude/worktrees/\n', ''), ('.playwright-cli/\n', ''))
    edit('README.md',
        ('It brings all tools, also for the voice, and Claude Code.\nLog in there once with `/login`.\n'
         'Claude Code can show a notification of the operating system when it waits for you.\n'
         'For that, keep `scripts/notify.sh` running on the host, outside the container.\nIt needs Linux with `notify-send`.\n'
         'The rules for coding agents are in `AGENTS.md`.\n', 'It brings all tools, also for the voice.\n'))

if SETUP:
    # All agents of all runs use the same model
    edit('.claude/agents/implementer.md', ('model: sonnet', 'model: opus'))
    edit('.claude/skills/implement-step/SKILL.md',
        ('- Use opus for judgment and sonnet for mechanical work, and pass it as `model` in the Agent call.\n'
         "  Without it, the model of the agent's frontmatter applies (`implementer`: sonnet, `reviewer`: opus).\n",
         '- Use opus for every agent.\n'),
        ('   Use `model: opus` when a part changes the solver, the guide or the color recognition.\n', ''))

if not TESTS:
    rm('e2e', 'tests', 'test-data', 'docs/testing.md', 'playwright.config.ts', 'scripts/coverage.ts', 'scripts/e2e-lock.ts',
       'tsconfig.e2e.json', 'tsconfig.tests.json')
    for f in os.listdir('docs'):
        if f.endswith('.png'): rm('docs/' + f)
    p = json.load(open('package.json'))
    for s in ('test:unit', 'test:e2e', 'screenshots', 'test:coverage', 'check:static', 'test:all'): del p['scripts'][s]
    p['scripts']['check'] = 'npm run format:check && npm run lint && npm run typecheck'
    if SETUP: p['scripts']['test:all'] = 'npm run check'
    for d in ('@axe-core/playwright', 'monocart-coverage-reports', 'npm-run-all2'): del p['devDependencies'][d]
    if not SETUP:
        del p['devDependencies']['@playwright/test']; del p['overrides']
    open('package.json', 'w').write(json.dumps(p, indent=2, ensure_ascii=False) + '\n')
    edit('tsconfig.json', ('"./tsconfig.node.json" },', '"./tsconfig.node.json" }'),
         ('    { "path": "./tsconfig.tests.json" },\n', ''), ('    { "path": "./tsconfig.e2e.json" }\n', ''))
    cut('vite.config.ts', '/**\n * Node replaces the types', '/**\n * The last commit')
    edit('vite.config.ts', ("import { stripTypeScriptTypes } from 'node:module'\n", ''),
         ('import type { BuildOptions, Plugin }', 'import type { Plugin }'),
         ("    ...(mode === 'coverage' && MEASURABLE),\n", ''),
         (", mode === 'coverage' && stripTypesLikeNode()]", ']'),
         ('defineConfig(({ mode }) => ({', 'defineConfig({'), ('\n}))\n', '\n})\n'))
    edit('.gitignore', ('test-results/\n', 'test-results/\n'), ('coverage/\n', ''), ('playwright-report/\n', ''))
    edit('scripts/port.ts',
         ('because Playwright would otherwise test the server of another one', 'because two of them can run at the same time'),
         ('\n// A server that already runs for the e2e tests has another build.\nexport const COVERAGE_PORT = PORT + 2\n'
          '// The coverage chooses another port, but shares test-results/ with the other runs, so the lock ignores the choice.\n'
          'export const E2E_LOCK_PORT = CHECKOUT_PORT + 3\nexport const E2E_PORT = CHOSEN_PORT ? PORT : PORT + 4\n', '\n'))
    edit('scripts/serve.ts', ('/** The build that GitHub Pages deploys, or the one that scripts/coverage.ts measures */',
                              '/** The build that GitHub Pages deploys */'))
    edit('src/app/solver.ts', ('Only for tests and for preparing exercises.', 'Only for preparing exercises.'))
    edit('docs/voice.md', ('A test fails when a text has no recording.\n', ''))
    edit('renovate.jsonc', ('each rebase runs all tests again', 'each rebase runs all checks again'),
         (', and a unit test fails when only one of them changes', ''))
    cut('README.md', '## Tour', '## Use')
    edit('README.md', ('runs all tests on every pull request', 'runs all checks on every pull request'),
         ('dev tools: tests, type check, formatter', 'dev tools: type check, linter, formatter'),
         ('npx playwright install chromium   # browser for the tests\n', ''),
         ('npm run test:all                  # format, lint, types, unit tests, end-to-end tests\n', ''),
         ('npm run check                     # the same without the end-to-end tests\n', 'npm run check                     # format, lint, types\n'),
         ('npm run test:coverage             # all tests, and which code of the app they reach\n', ''),
         ('npm run screenshots               # renews the pictures in docs/ that have changed\n', ''),
         ('[docs/testing.md](docs/testing.md) explains the tests, the coverage and the pictures.\n', ''))
    w = '.github/workflows/pages.yml'
    edit(w, ('name: Test and deploy', 'name: Check and deploy'),
         (', because other fonts and libraries change the pictures in docs/', ''),
         ('      # DejaVu draws the check marks in the pictures, because Andika has none.\n', ''), (' fonts-dejavu-core', ''),
         ('      - run: npx playwright install --with-deps chromium\n', ''),
         ('npm run check:static', 'npm run check'),
         ('      # Runs all tests, and also fails when they reach too little of the app\n      - run: npm run test:coverage\n', ''),
         ('  test:\n    runs-on', '  check:\n    runs-on'), ('group: test-$', 'group: check-$'), ('needs: test\n', 'needs: check\n'))
    cut(w, '      # Checks updates and offline use', '      - uses: actions/upload-artifact')
    cut(w, '      # The screenshots and traces', '  deploy:')
    s = open(w).read().replace('retention-days: 7\n          overwrite: true\n  deploy:', 'retention-days: 7\n          overwrite: true\n\n  deploy:')
    open(w, 'w').write(s)

    if SETUP:
        edit('AGENTS.md',
            ('  A mistake there can keep users on an old version, so `e2e/offline.spec.ts` has to pass before a deploy.\n',
             '  A mistake there can keep users on an old version.\n'),
            ('- Logic goes into the modules without page access, where unit tests cover it.\n', '- Logic goes into the modules without page access.\n'),
            ('so page code cannot use Node, and tested logic cannot use the page.', 'so page code cannot use Node.'),
            ('- Node runs the modules, the unit tests and the scripts without a build.', '- Node runs the modules and the scripts without a build.'),
            ('\n  Tests use 360x640 px as the smallest size.\n  At 320 px, `e2e/layout.spec.ts` only checks that nothing is cut off at the side.\n', '\n'),
            ('- Keep the app accessible.\n  axe checks labels, contrast and the size of what the user taps in `e2e/layout.spec.ts`, at 360 px width.\n',
             '- Keep the app accessible.\n  This covers labels, contrast and the size of what the user taps.\n'),
            ('- Every text has a recording, and a test fails when one is missing.\n', '- Every text has a recording.\n'),
            ('- While iterating, run `npm run check` and single specs with `npx playwright test e2e/<name>.spec.ts`.\n'
             '  `npm run check` covers format, lint, types and unit tests in a few seconds.\n',
             '- While iterating, run `npm run check`.\n  It covers format, lint and types in a few seconds.\n'),
            ("- Don't run the whole e2e suite yourself, because the hook `scripts/verify-hook.ts` does.\n  The only exception is before you leave a worktree.\n  After an agent",
             '- The hook `scripts/verify-hook.ts` checks the work.\n  After an agent'),
            ('  There is no limit for the whole of `npm run test:all`, because its time grows with the number of tests.\n'
             '  Two rules apply instead:\n  - No e2e test takes longer than about 10 seconds on the machine of the user.\n'
             '  - A change does not make the app, the tooling or the existing tests clearly slower.\n',
             '  A change does not make the app or the tooling clearly slower.\n'),
            ('  Rule out first that new tests or a busy machine are the reason.\n', '  Rule out first that a busy machine is the reason.\n'))
        cut('AGENTS.md', '## Testing\n', '## Worktrees\n')
        edit('.claude/agents/implementer.md',
            ('src/, public/, tests/, e2e/ and scripts/', 'src/, public/ and scripts/'),
            ('- Read the e2e spec and the unit tests of the area before you change code.\n- Read `docs/testing.md` before you add or change tests.\n', ''),
            ('- Keep new tests fast, and compare their times with the speed rules in `AGENTS.md`.\n  Playwright only prints times with `--reporter=list`.\n', ''),
            ('- tests you added or changed\n', ''), ('- parts of the app, tests or tools', '- parts of the app or tools'))
        edit('.claude/agents/reviewer.md',
            ('   Is every changed behaviour covered by a test?\n   Are the expected values right?\n', ''),
            ('3. **Rules** in `AGENTS.md`, and those in `docs/testing.md` if the step changes tests.', '3. **Rules** in `AGENTS.md`.'),
            ('8. **Speed of the tests**, if the step changes tests, their setup or the drawing of the cube.\n'
             '   Run the changed specs and compare their times with the speed rules in `AGENTS.md`.\n'
             '   Look for repeated page loads, long solving in e2e tests and variants that belong into unit tests.\n', ''),
            ('probe the running app with the skill `explore-app` or run single spec files.\nDo not write your own Playwright configs or specs.\n',
             'probe the running app with the skill `explore-app`.\n'),
            ('slow app or test / nit', 'slow app / nit'))
        k = '.claude/skills/implement-step/SKILL.md'
        edit(k, ('Read only as much of the code and the tests of the area', 'Read only as much of the code of the area'),
             ('acceptance criteria as behaviours, i.e. the tests to add or change', 'acceptance criteria as behaviours'),
             ('pointers: spec files, the modules involved', 'pointers: the modules involved'),
             ('says that the app, tests or tools got slower', 'says that the app or tools got slower'))
        k = '.claude/skills/explore-app/SKILL.md'
        cut(k, '**A cube in a certain state.**', '**A phone with touch')
        edit(k, ('   For cubes in a certain state, see "Ready-made building blocks".\n', ''),
             ('Import the modules by absolute path, and use `scrambled(seed)` so that a result can be repeated.\n', 'Import the modules by absolute path.\n'),
             ('\n`e2e/support/fake-camera.ts` shows how to fake a camera, and recordings are for the user to listen to.', '\nRecordings are for the user to listen to.'))
        cut(k, '```ts\nimport { solve }', '## Limits')
        edit(k, ('Save this as `<scratchpad>/solver.ts` and run it with `node`:\n\n', 'Save a script as `<scratchpad>/solver.ts` and run it with `node`.\n\n'))
        edit('.claude/skills/worktree/SKILL.md', ('for `npm run dev`, `npm run serve` and the e2e tests, see', 'for `npm run dev` and `npm run serve`, see'))
        edit('.claude/skills/prose-style/SKILL.md', ('for example `see e2e/layout.spec.ts` or `see src/app/texts.ts`', 'for example `see src/app/texts.ts`'),
             ('what the code and its tests already say', 'what the code already says'), (', "the old behaviour" and "regression test for X"', ' and "the old behaviour"'))
        a = '.claude/agents/performance-analyst.md'
        edit(a, ('why the app itself, its tests, checks or the verify hook are slow', 'why the app itself, its checks or the verify hook are slow'),
             ('when a test or a change breaks', 'when a change breaks'),
             ('time each part on its own, list the slowest tests, and find out what limits them', 'time each part on its own, and find out what limits it'),
             ('**Test the promising fixes**', '**Try the promising fixes**'),
             ('4. **Check that the app behaves the same and the tests stay as strong.**\n'
              '   Break the app on purpose where a fix could make a test pass without checking anything.\n'
              '   Dropped tests, weaker assertions, fixed waits and retries that hide flaky tests are no fixes.\n',
              '4. **Check that the app behaves the same.**\n'),
             ('for its server and tests, because', 'for its server, because'),
             ('- Playwright counts all threads of the machine, also under `taskset`.\n  Set a fixed number of workers to simulate the small machine in CI.\n', ''))
        h = 'scripts/verify-hook.ts'
        cut(h, '/** Playwright sets FORCE_COLOR', '/**\n * Stop / SubagentStop block')
        edit(h, ('/**\n * Stop / SubagentStop block',
                 '/** The end of the output, which names the errors */\nfunction summary(output: string): string {\n'
                 "  return output.trimEnd().split('\\n').slice(-OUTPUT_LINES).join('\\n')\n}\n\n/**\n * Stop / SubagentStop block"),
             ('/** Tests fail until all recordings are there, and the end', '/** Texts miss their recordings until it ends, and the end'))
    subprocess.run('npm install --package-lock-only --ignore-scripts --no-audit --no-fund', shell=True, check=True, stdout=subprocess.DEVNULL)

subprocess.run('git init -q -b main', shell=True, check=True)
print('left to check:', flush=True)
pat = r'e2e|playwright|\btests?\b|\bspecs?\b|coverage|screenshot' if not TESTS else r'AGENTS|skill|verify-hook|notify\.sh|\.claude'
subprocess.run(['grep', '-rnIiE', pat, '.', '--exclude-dir=.git', '--exclude-dir=node_modules', '--exclude=package-lock.json', '--exclude=uv.lock'])
