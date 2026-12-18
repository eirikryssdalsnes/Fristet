// Sparemål: navn, målbeløp og fremdrift. Et mål teller alt som er logget
// etter at det ble opprettet.

import * as state from '../state.js';
import { esc } from '../dom.js';
import { kr, krNumber, krInput, parseKr, shortDate } from '../format.js';
import { icon, goalIcon, goalDot, GOAL_ICONS } from '../components/icons.js';
import { openSheet } from '../components/sheet.js';
import { showToast } from '../components/toast.js';

function iconPicker(selected) {
  return `
    <fieldset class="icon-picker">
      <legend class="field-label">Ikon</legend>
      ${Object.entries(GOAL_ICONS).map(([key, def]) => `
        <label class="icon-option">
          <input type="radio" name="icon" value="${key}" ${key === selected ? 'checked' : ''}>
          <span class="icon-option-face" title="${esc(def.label)}">${goalIcon(key, 24)}</span>
          <span class="visually-hidden">${esc(def.label)}</span>
        </label>`).join('')}
    </fieldset>`;
}

function openGoalEditor(goal = null) {
  const isNew = !goal;
  openSheet({
    title: isNew ? 'Nytt mål' : 'Endre mål',
    body: `
      <form novalidate>
        <label class="field">
          <span class="field-label">Hva sparer du til?</span>
          <input class="input" name="name" type="text" maxlength="40" autocomplete="off"
            value="${esc(goal?.name || '')}" placeholder="For eksempel Ny sykkel" ${isNew ? 'autofocus' : ''}>
        </label>
        <label class="field">
          <span class="field-label">Målbeløp</span>
          <span class="input-amount">
            <input class="input" name="target" type="text" inputmode="decimal" autocomplete="off"
              value="${goal ? krInput(goal.target) : ''}" placeholder="0">
          </span>
        </label>
        ${iconPicker(goal?.icon || 'flagg')}
        ${isNew ? '<p class="hint">Alt du sparer fra nå av, teller mot målet.</p>' : ''}
        <p class="field-error" data-error></p>
        <div class="sheet-actions">
          <button class="btn btn-block" type="submit">${isNew ? 'Opprett mål' : 'Lagre'}</button>
          ${isNew ? '' : '<button class="btn btn-block btn-danger" type="button" data-delete>Slett mål</button>'}
        </div>
      </form>`,
    onMount(el, close) {
      const form = el.querySelector('form');
      const error = el.querySelector('[data-error]');
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const name = form.elements.namedItem('name').value.trim();
        const target = parseKr(form.elements.namedItem('target').value);
        const iconKey = form.elements.namedItem('icon').value || 'flagg';
        if (!name) { error.textContent = 'Gi målet et navn.'; return; }
        if (!target) { error.textContent = 'Skriv et beløp, for eksempel 2000.'; return; }
        try {
          if (isNew) await state.addGoal({ name, target, icon: iconKey });
          else await state.updateGoal(goal.id, { name, target, icon: iconKey });
          close();
        } catch {
          error.textContent = 'Kunne ikke lagre. Prøv igjen.';
        }
      });
      el.querySelector('[data-delete]')?.addEventListener('click', async () => {
        close();
        await state.removeGoal(goal.id);
        showToast(`${goal.name} er slettet`, { action: 'Angre', onAction: () => state.restoreGoal(goal.id) });
      });
    }
  });
}

function goalCard(goal) {
  const progress = state.goalProgress(goal);
  const share = Math.min(1, progress / goal.target);
  const done = Boolean(goal.completedAt);
  const status = done
    ? `<span class="goal-done">${icon('check', 16)} Nådd ${shortDate(new Date(goal.completedAt))}</span>`
    : `<span>Siden ${shortDate(new Date(goal.createdAt))}</span>`;
  return `
    <li>
      <button class="goal ${done ? 'is-done' : ''}" type="button" data-goal="${goal.id}">
        <span class="goal-head">${goalDot(goal.icon)}<span class="goal-name">${esc(goal.name)}</span></span>
        <span class="goal-amount num"><strong>${krNumber(progress)}</strong> av ${kr(goal.target)}</span>
        <span class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(share * 100)}"
          aria-label="${esc(goal.name)}"><span class="progress-fill" style="width:${(share * 100).toFixed(1)}%"></span></span>
        <span class="goal-meta">${status}${done ? '' : `<span class="num">${kr(Math.max(0, goal.target - progress))} igjen</span>`}</span>
      </button>
    </li>`;
}

export function render(el) {
  const goals = [...state.goals()].sort((a, b) =>
    Boolean(a.completedAt) - Boolean(b.completedAt) || a.createdAt.localeCompare(b.createdAt));

  el.innerHTML = `
    <div class="page-head">
      <h1 class="page-title">Mål</h1>
      ${goals.length ? `<button class="round-btn" type="button" data-new-goal aria-label="Nytt mål">${icon('plus', 22)}</button>` : ''}
    </div>
    ${goals.length
      ? `<ul class="goal-list">${goals.map(goalCard).join('')}</ul>`
      : `<div class="card-pad empty">
          <p>Sett et mål, så ser du hvor langt sparingen har kommet.</p>
          <button class="btn" type="button" data-new-goal>Nytt mål</button>
        </div>`}`;

  el.querySelectorAll('[data-new-goal]').forEach(b => b.addEventListener('click', () => openGoalEditor()));
  el.querySelectorAll('[data-goal]').forEach(b => b.addEventListener('click', () =>
    openGoalEditor(state.goals().find(g => g.id === b.dataset.goal))));
}
