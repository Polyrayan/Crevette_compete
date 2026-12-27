/** Partage par le téléphone, sinon copie. Renvoie le message à afficher, ou null s'il n'y a rien à dire. */
export async function shareLink({ text, url, fallback }: { text: string; url: string; fallback: string }): Promise<string | null> {
  try {
    if (navigator.share) { await navigator.share({ title: 'Les Crevettes de Compète', text, url }); return null; }
    await navigator.clipboard.writeText(url);
    return 'Lien copié !';
  } catch (error) { return (error as Error).name === 'AbortError' ? null : fallback; }
}
