// Ao abrir um título de um amigo (feed, Home, perfil dele) o modal recebe a linha da biblioteca DELE.
// Tudo o que é pessoal dele tem de sair antes: senão, ao adicionar o título à tua biblioteca, a capa personalizada,
// a review, as datas e as repetições dele seguiam juntas e ficavam gravadas como se fossem tuas.
export const FRIEND_PERSONAL_KEYS = [
  "userId",
  "userStatus", "userRating", "addedAt", "completedAt", "updatedAt",
  "userNote", "note", "notes", "review", "reviewAt", "hasReview", "reviewShared",
  "revisions", "again",
  "customCover",
  "lastChapter", "chaptersRead", "totalChapters",
  "importedFrom", "importedAt",
];

export function stripPersonal(it) {
  const out = { ...(it || {}) };
  FRIEND_PERSONAL_KEYS.forEach(k => { delete out[k]; });
  return out;
}
