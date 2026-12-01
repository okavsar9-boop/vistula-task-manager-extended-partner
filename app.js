import { request, readAll } from './api.js';

const taskForm = document.querySelector('#task-form');
const categoryForm = document.querySelector('#category-form');
const taskCategory = document.querySelector('#task-category');
const categoryFilter = document.querySelector('#category-filter');
const statusFilter = document.querySelector('#status-filter');
const list = document.querySelector('#tasks');
const message = document.querySelector('#message');
const saveTask = document.querySelector('#save-task');
const cancelEdit = document.querySelector('#cancel-edit');
const editorTitle = document.querySelector('#editor-title');
let editingId = null;
let loadVersion = 0;
let mutating = false;

async function loadCategories() {
  const categories = await readAll('categories', { select: '*' });
  const selectedFilter = categoryFilter.value;
  const selectedCategory = taskCategory.value;
  categoryFilter.replaceChildren(new Option('All categories', ''));
  taskCategory.replaceChildren(new Option('Choose a category', ''));
  const categoryList = document.querySelector('#category-list');
  categoryList.replaceChildren();
  for (const category of categories) {
    categoryFilter.add(new Option(category.name, category.id));
    taskCategory.add(new Option(category.name, category.id));
    const item = document.createElement('li');
    item.textContent = category.name;
    categoryList.append(item);
  }
  categoryFilter.value = selectedFilter;
  taskCategory.value = selectedCategory;
}

async function loadTasks() {
  const version = ++loadVersion;
  const params = { select: '*,categories(name)' };
  if (categoryFilter.value) params.category_id = 'eq.' + categoryFilter.value;
  if (statusFilter.value) params.completed = 'eq.' + statusFilter.value;
  message.textContent = 'Loading tasks…';
  list.replaceChildren();
  try {
    const tasks = await readAll('tasks', params);
    if (version !== loadVersion) return;
    const completed = tasks.filter(task => task.completed).length;
    document.querySelector('#total-count').textContent = tasks.length;
    document.querySelector('#pending-count').textContent = tasks.length - completed;
    document.querySelector('#complete-count').textContent = completed;
    for (const task of tasks.reverse()) renderTask(task);
    message.textContent = tasks.length ? '' : 'No tasks match these filters.';
  } catch (error) {
    if (version === loadVersion) message.textContent = error.message;
  }
}

function renderTask(task) {
  const item = document.querySelector('#task-template').content.firstElementChild.cloneNode(true);
  item.classList.toggle('done', task.completed);
  item.querySelector('h3').textContent = task.title;
  item.querySelector('.meta').textContent =
    task.categories.name + ' · ' + (task.completed ? 'Completed' : 'Incomplete');
  item.querySelector('.description').textContent = task.description || '';
  const toggle = item.querySelector('[data-action="toggle"]');
  toggle.textContent = task.completed ? 'Mark incomplete' : 'Mark completed';
  toggle.onclick = () => mutate(() => request('tasks', { id: 'eq.' + task.id }, 'PATCH', {
    completed: !task.completed
  }));
  item.querySelector('[data-action="edit"]').onclick = () => {
    editingId = task.id;
    editorTitle.textContent = 'Edit task';
    saveTask.textContent = 'Save changes';
    cancelEdit.hidden = false;
    taskForm.elements.title.value = task.title;
    taskForm.elements.description.value = task.description || '';
    taskCategory.value = task.category_id;
    taskForm.elements.title.focus();
  };
  item.querySelector('[data-action="delete"]').onclick = () => {
    if (confirm('Delete this task?')) mutate(async () => {
      await request('tasks', { id: 'eq.' + task.id }, 'DELETE');
      if (editingId === task.id) resetEditor();
    });
  };
  list.append(item);
}

function resetEditor() {
  taskForm.reset();
  editingId = null;
  editorTitle.textContent = 'New task';
  saveTask.textContent = 'Add task';
  cancelEdit.hidden = true;
}

async function mutate(action) {
  if (mutating) return;
  mutating = true;
  const controls = [...document.querySelectorAll('button:not(:disabled), input, textarea, select')];
  controls.forEach(control => { control.disabled = true; });
  try {
    await action();
    await loadTasks();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    controls.forEach(control => { control.disabled = false; });
    mutating = false;
  }
}

taskForm.onsubmit = event => {
  event.preventDefault();
  const title = taskForm.elements.title.value.trim();
  if (!title) {
    message.textContent = 'Enter a task title.';
    return;
  }
  const task = {
    title,
    description: taskForm.elements.description.value.trim() || null,
    category_id: taskCategory.value
  };
  mutate(async () => {
    if (editingId === null) await request('tasks', {}, 'POST', task);
    else await request('tasks', { id: 'eq.' + editingId }, 'PATCH', task);
    resetEditor();
  });
};

categoryForm.onsubmit = event => {
  event.preventDefault();
  const name = categoryForm.elements.name.value.trim();
  if (!name) {
    message.textContent = 'Enter a category name.';
    return;
  }
  mutate(async () => {
    await request('categories', {}, 'POST', { name });
    categoryForm.reset();
    await loadCategories();
  });
};

cancelEdit.onclick = resetEditor;
categoryFilter.onchange = loadTasks;
statusFilter.onchange = loadTasks;

try {
  await loadCategories();
  saveTask.disabled = false;
  const refresh = document.querySelector('#refresh-tasks');
  refresh.disabled = false;
  refresh.onclick = loadTasks;
  categoryForm.querySelector('button').disabled = false;
  await loadTasks();
} catch (error) {
  message.textContent = error.message;
}
