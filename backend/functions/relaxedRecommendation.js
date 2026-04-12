/**
 * Relaxed recommendation search.
 *
 * Optional filter params (added in v2):
 *   options.exclude_prac_id  – integer, exclude a specific practitioner from results
 *   options.searchable_only  – boolean, when true only return contact_details rows
 *                              where is_searchable=true OR firebase_uid IS NULL (legacy)
 */

async function exactMatchQuery(db, params, options = {}) {
  const where = [];
  const values = [];
  let i = 1;

  if (params.first_name) {
    where.push(`p.first_name ILIKE $${i++}`);
    values.push(`%${params.first_name}%`);
  }
  if (params.last_name) {
    where.push(`p.last_name ILIKE $${i++}`);
    values.push(`%${params.last_name}%`);
  }
  if (params.speciality) {
    where.push(`p.speciality ILIKE $${i++}`);
    values.push(`%${params.speciality}%`);
  }
  if (params.suburb) {
    where.push(`pr.suburb ILIKE $${i++}`);
    values.push(`%${params.suburb}%`);
  }

  if (where.length === 0) return [];

  // Searchable filter: only show rows that are legacy (firebase_uid IS NULL) or opted in
  if (options.searchable_only) {
    where.push(`(c.is_searchable = true OR c.firebase_uid IS NULL)`);
  }

  // Exclude caller's own practitioner
  if (options.exclude_prac_id) {
    where.push(`p.prac_id != $${i++}`);
    values.push(options.exclude_prac_id);
  }

  const sql = `
    SELECT *
    FROM contact_details c
    JOIN practitioner p ON p.prac_id = c.prac_id
    JOIN practice pr ON pr.practice_id = c.practice_id
    WHERE ${where.join(" AND ")}
    LIMIT 5
  `;

  const result = await db.query(sql, values);
  return result.rows;
}

async function scoredRecommendationQuery(db, params, limit = 5, options = {}) {
  const scoreParts = [];
  const values = [];
  let i = 1;

  if (params.first_name) {
    scoreParts.push(`CASE WHEN p.first_name ILIKE $${i++} THEN 2 ELSE 0 END`);
    values.push(`%${params.first_name}%`);
  }
  if (params.last_name) {
    scoreParts.push(`CASE WHEN p.last_name ILIKE $${i++} THEN 3 ELSE 0 END`);
    values.push(`%${params.last_name}%`);
  }
  if (params.speciality) {
    scoreParts.push(`CASE WHEN p.speciality ILIKE $${i++} THEN 5 ELSE 0 END`);
    values.push(`%${params.speciality}%`);
  }
  if (params.suburb) {
    scoreParts.push(`CASE WHEN pr.suburb ILIKE $${i++} THEN 4 ELSE 0 END`);
    values.push(`%${params.suburb}%`);
  }
  if (params.post_code) {
    scoreParts.push(`CASE WHEN pr.post_code = $${i++} THEN 3 ELSE 0 END`);
    values.push(params.post_code);
  }

  if (scoreParts.length === 0) return [];

  const extraWhere = [];
  if (options.searchable_only) {
    extraWhere.push(`(c.is_searchable = true OR c.firebase_uid IS NULL)`);
  }
  if (options.exclude_prac_id) {
    extraWhere.push(`p.prac_id != $${i++}`);
    values.push(options.exclude_prac_id);
  }
  const whereClause = extraWhere.length > 0 ? `WHERE ${extraWhere.join(" AND ")}` : "";

  const sql = `
    SELECT
      p.prac_id,
      p.first_name,
      p.last_name,
      p.speciality,
      pr.practice_name,
      pr.suburb,
      (${scoreParts.join(" + ")}) AS score
    FROM contact_details c
    JOIN practitioner p ON p.prac_id = c.prac_id
    JOIN practice pr ON pr.practice_id = c.practice_id
    ${whereClause}
    ORDER BY score DESC
    LIMIT ${parseInt(limit)}
  `;

  const result = await db.query(sql, values);
  return result.rows;
}

async function searchWithRecommendation(db, params, limit = 5, options = {}) {
  const exact = await exactMatchQuery(db, params, options);
  if (exact.length > 0) {
    return { type: "exact", results: exact };
  }
  const recommended = await scoredRecommendationQuery(db, params, limit, options);
  return { type: "recommended", results: recommended };
}

module.exports = searchWithRecommendation;
