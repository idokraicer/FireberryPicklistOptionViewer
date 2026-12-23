// Pure helpers for ordering and archiving environments. Order = array order; archived envs carry archived:true.
const EnvOrder = {
 split(list) { return { active: list.filter(e => !e.archived), archived: list.filter(e => e.archived) }; },
 // Move an active environment by `delta` places (-1 up, +1 down) among active environments only.
 move(list, id, delta) {
  const { active, archived } = EnvOrder.split(list);
  const from = active.findIndex(e => e.id === id), to = from + delta;
  if (from < 0 || to < 0 || to >= active.length) return list;
  const next = active.slice(); const [item] = next.splice(from, 1); next.splice(to, 0, item);
  return [...next, ...archived];
 },
 // Place active environment `id` at the position of active environment `targetId` (drag and drop).
 moveTo(list, id, targetId) {
  const { active } = EnvOrder.split(list);
  const from = active.findIndex(e => e.id === id), to = active.findIndex(e => e.id === targetId);
  return from < 0 || to < 0 || from === to ? list : EnvOrder.move(list, id, to - from);
 },
 // Archived envs go to the top of the archive; restored envs go to the end of the active list.
 setArchived(list, id, archived) {
  const env = list.find(e => e.id === id);
  if (!env || !!env.archived === archived) return list;
  const { active, archived: old } = EnvOrder.split(list.filter(e => e.id !== id));
  const changed = { ...env, archived };
  if (!archived) delete changed.archived;
  return [...active, changed, ...old]; // end of active list when restored, top of archive when archived
 },
 // Restore an archived environment next to active environment `targetId`.
 restoreAt(list, id, targetId, after) {
  const restored = EnvOrder.setArchived(list, id, false);
  if (restored === list) return list;
  const { active } = EnvOrder.split(restored);
  const target = active.findIndex(e => e.id === targetId);
  return target < 0 ? restored : EnvOrder.move(restored, id, target + (after ? 1 : 0) - (active.length - 1));
 }
};
