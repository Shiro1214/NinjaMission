import Phaser from 'phaser';
import { WORLDS } from '../core/catalogue';
import { problemText, workedAnswerText, type Op } from '../core/math';
import { assignments, bossGoal, makeSet, parseQuestions, removeMission, saveMission, type Assignment, type Mission } from '../core/studio';
import { formatTime } from '../strings';
import './studio.css';

const pictures = import.meta.glob<string>('../art/worlds/*.webp', { eager: true, import: 'default' });
const art = (world: number) => pictures[`../art/worlds/${WORLDS[world]?.theme}.webp`];
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const summary = (m: Mission) => [
  m.questions.length === 1 ? '1 question' : m.questions.length + ' questions',
  m.choices + ' ghosts', m.seconds ? '~' + m.seconds + 's each' : 'Untimed',
  m.boss ? 'Boss • Get ' + bossGoal(m) + ' right' : '',
].filter(Boolean).join('  ·  ');

export class StudioScene extends Phaser.Scene {
  private root!: HTMLElement;
  private kids = false;

  constructor() { super('Studio'); }

  create(data: { kids?: boolean; report?: string }): void {
    this.kids = !!data.kids;
    this.root = document.createElement('main');
    this.root.id = 'studio';
    this.root.style.backgroundImage = `linear-gradient(#15132acf,#15132aee), url("${art(0)}")`;
    document.body.append(this.root);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.root.remove());
    const mission = assignments().find(m => m.id === data.report);
    if (mission) this.report(mission);
    else this.library();
  }

  private get<T extends HTMLElement = HTMLElement>(selector: string): T {
    return this.root.querySelector<T>(selector)!;
  }

  private page(title: string, content: string, back: () => void, action = ''): void {
    this.root.innerHTML = `<div class="sheet"><header><button id="back">‹ Back</button><h1>${title}</h1>${action}</header>${content}
      <p role="alert"></p></div>`;
    this.root.scrollTop = 0;
    this.get('#back').onclick = back;
  }

  private error(message = 'Could not save. Check your browser storage and try again.'): void {
    const box = this.get('[role=alert]');
    box.textContent = message;
    box.scrollIntoView({ block: 'nearest' });
  }

  private play(m: Mission): void {
    this.scene.start('Game', { mode: 'mission', mission: m });
  }

  private library(): void {
    const list = assignments();
    this.page(this.kids ? 'My missions' : 'Sensei Studio', `
      <div id="library"></div>
      ${list.length ? '' : `<section class="welcome">
        <img src="${pictures['../art/worlds/hero.webp']}" alt="">
        <div><h2>Make your first mission</h2><p>Turn a few maths questions into a ninja adventure. Pick a world, add a reward and see which questions need another go.</p>
        <div class="actions"><button class="gold" id="first">Create mission</button><button id="sample">Try a sample</button></div></div></section>`}
      <footer>${this.kids ? 'Choose a mission to play.' : 'For parents • Missions and the last 10 results per mission stay in this browser on this device.'}</footer>`,
      () => this.scene.start('Title'), this.kids ? '<button id="manage">Sensei Studio</button>' : list.length ? '<button class="gold" id="new">+ New mission</button>' : '');
    if (this.kids) this.get('#manage').onclick = () => { this.kids = false; this.library(); };
    if (!this.kids || !list.length) this.get('#new, #first').onclick = () => { this.kids = false; this.editor(); };
    if (!list.length) this.get('#sample').onclick = () => {
      this.kids = false;
      this.editor({
        name: 'Moonlight challenge', questions: parseQuestions('8 + 4, 14 - 6, 3 × 5, 20 ÷ 4, 7 + 9'),
        world: 4, choices: 3, seconds: 0, boss: true, message: 'Great focus, ninja!', reward: 'Choose tonight’s story',
      });
    };
    for (const m of list) {
      const card = document.createElement('section');
      const latest = m.attempts[0];
      card.className = 'mission';
      card.innerHTML = `<div class="cover" style="background-image:url('${art(m.world)}')"><span>${WORLDS[m.world]?.name}</span></div>
        <div class="copy"><h2>${escape(m.name)}</h2><p>${summary(m)}</p>
        ${latest ? `<p>Last run • ${latest.outcomes.filter(o => o === 'correct').length} / ${m.questions.length} correct</p>` : ''}
        <div class="actions"><button class="gold">Play</button>${this.kids ? '' : `<button>Edit</button><button ${latest ? '' : 'disabled'}>Results</button><button class="danger">Delete</button>`}</div></div>`;
      this.get('#library').append(card);
      const [play, edit, report, del] = card.querySelectorAll('button');
      play!.onclick = () => this.play(m);
      if (edit) edit.onclick = () => this.editor(m);
      if (report) report.onclick = () => this.report(m);
      if (del) del.onclick = () => {
        if (!confirm(`Delete “${m.name}” and its results?`)) return;
        if (removeMission(m.id)) this.library();
        else this.error();
      };
    }
  }

  private editor(m?: Omit<Mission, 'id'> & Partial<Pick<Assignment, 'id' | 'attempts'>>): void {
    let dirty = false;
    this.page(m?.id ? 'Edit mission' : 'New mission', `<form novalidate>
      <section class="questions">
        <label>Mission name<input id="name" required maxlength="32" placeholder="Friday’s maths challenge"></label>
        <div class="generator">
          <div class="row"><label>Operation<select id="operation"><option>+</option><option value="-">−</option><option>×</option><option>÷</option><option>Mixed</option></select></label>
          <label id="limit">Up to<select id="max"><option>10</option><option selected>20</option><option>100</option></select></label>
          <label>Count<input type="number" id="count" min="1" max="20" value="6"></label>
          <button type="button" id="generate">Generate</button></div>
          <div id="tables" hidden>Tables <div class="tables">${Array.from({length:12}, (_, i) => `<label><input type="checkbox" value="${i+1}" ${[2,5,10].includes(i+1) ? 'checked' : ''}><span>${i+1}</span></label>`).join('')}</div></div>
        </div>
        <label>Questions <small>One per line or separated by commas</small><textarea id="questions" rows="6" spellcheck="false" placeholder="7 + 5&#10;15 − 8&#10;6 × 4&#10;24 ÷ 6"></textarea></label>
        <div id="preview" aria-live="polite"></div>
      </section>
      <section class="settings">
        <div class="cover" id="landscape"></div>
        <label>World<select id="world">${WORLDS.map(w => `<option value="${w.index}">${w.name}</option>`).join('')}</select></label>
        <div class="row"><label>Difficulty<select id="choices">${[2,3,4,5].map(n => `<option value="${n}">${n} ghosts</option>`).join('')}</select></label>
        <label>Time per question<select id="seconds"><option value="0">Untimed</option>${[30,15,8].map(n => `<option value="${n}">About ${n}s</option>`).join('')}</select></label></div>
        <label class="boss"><input type="checkbox" id="boss"> Boss battle <small>Beat it with 80% correct</small></label>
        <label>Finish message<input id="message" maxlength="60" placeholder="I’m proud of you!"></label>
        <label>Reward for finishing<input id="reward" maxlength="42" placeholder="Choose tonight’s story"></label>
      </section>
      <div class="actions"><button type="submit">Save mission</button><button class="gold" type="submit" value="play">Save &amp; play</button></div>
    </form>`, () => { if (!dirty || confirm('Discard your changes?')) this.library(); });
    const input = (id: string) => this.get<HTMLInputElement>('#' + id);
    const questions = this.get<HTMLTextAreaElement>('#questions');
    const form = this.get<HTMLFormElement>('form');
    form.oninput = () => { dirty = true; };
    input('name').value = m?.name ?? '';
    input('message').value = m?.message ?? '';
    input('reward').value = m?.reward ?? '';
    input('world').value = String(m?.world ?? 0);
    input('seconds').value = String(m?.seconds ?? 0);
    input('choices').value = String(m?.choices ?? 3);
    input('boss').checked = !!m?.boss;
    questions.value = m?.questions.map(problemText).join('\n') ?? '';
    const updateWorld = () => { this.get('#landscape').style.backgroundImage = `url("${art(Number(input('world').value))}")`; };
    updateWorld();
    input('world').onchange = updateWorld;
    const preview = () => {
      const box = this.get('#preview');
      try {
        const set = parseQuestions(questions.value);
        box.textContent = set.length + ' / 20   •   Answers   ' + set.map(q => q.answer).join(' · ');
        box.className = '';
      } catch (e) {
        box.textContent = (e as Error).message;
        box.className = 'danger';
      }
    };
    preview();
    questions.oninput = preview;
    input('operation').onchange = () => {
      const op = input('operation').value;
      this.get('#tables').hidden = op === '+' || op === '-';
      this.get('#limit').hidden = op === '×' || op === '÷';
    };
    input('generate').onclick = () => {
      const op = input('operation').value;
      const ops: Op[] = op === 'Mixed' ? ['+', '-', '×', '÷'] : [op as Op];
      const tables = [...this.root.querySelectorAll<HTMLInputElement>('#tables :checked')].map(t => Number(t.value));
      if (!tables.length && !this.get('#tables').hidden) return this.error('Select at least one table.');
      const count = Number(input('count').value);
      if (!Number.isInteger(count) || count < 1 || count > 20) return this.error('Generate 1 to 20 questions.');
      if (questions.value.trim() && !confirm('Replace the current questions with a generated set?')) return;
      questions.value = makeSet({ ops, tables, maxFactor: 12, max: Number(input('max').value) }, count).map(problemText).join('\n');
      dirty = true;
      this.get('[role=alert]').textContent = '';
      preview();
    };
    form.onsubmit = e => {
      e.preventDefault();
      const name = input('name').value.trim();
      if (!name) return this.error('Give your mission a name.');
      let set;
      try { set = parseQuestions(questions.value); }
      catch { questions.focus(); preview(); return; }
      const mission: Mission = {
        id: m?.id ?? crypto.getRandomValues(new Uint32Array(4)).join('-'), name, questions: set, choices: Number(input('choices').value),
        world: Number(input('world').value), seconds: Number(input('seconds').value), boss: input('boss').checked,
        message: input('message').value.trim(), reward: input('reward').value.trim(),
      };
      const current = assignments().find(item => item.id === mission.id);
      if (current?.attempts.length && JSON.stringify(current.questions) !== JSON.stringify(set) && !confirm('Changing questions clears earlier results for this mission. Continue?')) return;
      if (!saveMission(mission)) return this.error();
      if ((e.submitter as HTMLButtonElement)?.value === 'play') this.play(mission);
      else this.library();
    };
  }

  private report(m: Assignment): void {
    this.page('Mission results', `<section class="report"><h2>${escape(m.name)}</h2>
      <label>Attempt<select>${m.attempts.map((a,i) => `<option value="${i}">${new Date(a.date).toLocaleString()} • ${a.outcomes.filter(o => o === 'correct').length}/${m.questions.length}</option>`).join('')}</select></label>
      <div id="detail"></div></section>`, () => this.library());
    const show = () => {
      const a = m.attempts[Number(this.get<HTMLSelectElement>('select').value)];
      if (!a) return;
      const n = a.outcomes.filter(o => o === 'correct').length;
      const missed = m.questions.filter((_, i) => a.outcomes[i] !== 'correct');
      this.get('#detail').innerHTML = `<h2>${Math.round(100*n/m.questions.length)}% correct · ${formatTime(a.elapsed)}</h2>
        <p>${missed.length ? 'Practise next • ' + missed.map(problemText).join(', ') : 'Every answer was right!'}</p>
        ${missed.length ? '<div class="actions"><button class="gold" id="retry">Make a mission from missed questions</button></div>' : ''}
        ${a.outcomes.map((o,i) => `<div class="fact"><strong>${workedAnswerText(m.questions[i]!)}</strong><span>${{correct:'✓ Correct',wrong:'× Wrong ghost',escaped:'Time ran out'}[o]}</span></div>`).join('')}`;
      if (missed.length) this.get('#retry').onclick = () => this.editor({
        ...m, id: undefined, name: ('Retry • ' + m.name).slice(0, 32), questions: missed, attempts: [], reward: '', message: '', seconds: 0,
      });
    };
    this.get('select').onchange = show;
    show();
  }
}
