import { readAll } from './api.js';

const $ = (id) => document.getElementById(id);
const refreshButton = $('refresh-statistics');
const message = $('stats-message');
let loadVersion = 0;

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle('error', isError);
}

// Every number is calculated here from the rows returned by the REST API.
// Nothing is hardcoded: new, edited or deleted tasks change the result.
function calculate(tasks, categories) {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.completed).length;
  const percent = total === 0 ? 0 : (completed / total) * 100;
  const perCategory = categories.map((category) => ({
    name: category.name,
    count: tasks.filter((task) => task.category_id === category.id).length,
  }));
  return { total, completed, incomplete: total - completed, percent, perCategory };
}

function render(stats) {
  $('total-tasks').textContent = stats.total;
  $('completed-tasks').textContent = stats.completed;
  $('incomplete-tasks').textContent = stats.incomplete;
  $('completed-percent').textContent = stats.percent.toFixed(1) + '%';

  const container = $('category-stats');
  container.replaceChildren();
  if (stats.perCategory.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No categories yet.';
    container.append(empty);
    return;
  }
  const max = Math.max(1, ...stats.perCategory.map((row) => row.count));
  for (const row of stats.perCategory) {
    const item = document.createElement('div');
    item.className = 'cat-row';
    const name = document.createElement('span');
    name.className = 'cat-name';
    name.textContent = row.name; // textContent: category names are user input
    const bar = document.createElement('div');
    bar.className = 'bar';
    const fill = document.createElement('span');
    fill.style.width = (row.count / max) * 100 + '%';
    bar.append(fill);
    const count = document.createElement('span');
    count.className = 'cat-count';
    count.textContent = row.count;
    item.append(name, bar, count);
    container.append(item);
  }
}

async function loadStatistics() {
  const version = ++loadVersion;
  refreshButton.disabled = true;
  showMessage('Loading latest data…');
  try {
    const [tasks, categories] = await Promise.all([
      readAll('tasks', { select: 'id,completed,category_id' }),
      readAll('categories', { select: 'id,name' }),
    ]);
    if (version !== loadVersion) return; // a newer refresh is already running
    render(calculate(tasks, categories));
    showMessage('');
    $('updated-at').textContent = 'Last updated: ' + new Date().toLocaleString();
  } catch (error) {
    if (version === loadVersion) showMessage(error.message || 'Could not load statistics.', true);
  } finally {
    if (version === loadVersion) refreshButton.disabled = false;
  }
}

refreshButton.addEventListener('click', loadStatistics);
loadStatistics();
