// Daily enrollment summary: for every enrollment document, record today's entry count.

/**
 * @param {ReturnType<typeof import('./google.mjs').firestore>} db
 * @param {Date} [now]
 * @returns {Promise<{ date: string, updated: number }>}
 */
export async function summarize(db, now = new Date()) {
  const today = now.toISOString().substring(0, 10)
  const snapshot = await db.collection('seis').get()
  const docs = snapshot.docs.filter((doc) => doc.id !== 'courses')
  await Promise.all(
    docs.map((doc) =>
      db.doc(`summaire/${doc.id}`).set({ [today]: Object.keys(doc.data()).length }, { merge: true })
    )
  )
  return { date: today, updated: docs.length }
}
