function update() {
  const minutes = (get('end').valueAsNumber - get('start').valueAsNumber) / 60000;
  show(Number.isFinite(minutes) ? (minutes + 1440) % 1440 : 'Pending');
}
get('start').oninput = get('end').oninput = update;
update();
