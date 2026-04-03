function exactMatchQuery(db, params) {
  const where = [];
  const values = [];

  if (params.first_name) {
    where.push("p.first_name LIKE ?");
    values.push(`%${params.first_name}%`);
  }

  if (params.last_name) {
    where.push("p.last_name LIKE ?");
    values.push(`%${params.last_name}%`);
  }

  if (params.speciality) {
    where.push("p.speciality LIKE ?");
    values.push(`%${params.speciality}%`);
  }

  if (params.suburb) {
    where.push("pr.suburb LIKE ?");
    values.push(`%${params.suburb}%`);
  }

  if (where.length === 0) return [];

  const sql = `
    SELECT *
    FROM contact_details c
    JOIN practitioner p ON p.prac_id = c.prac_id
    JOIN practice pr ON pr.practice_id = c.practice_id
    WHERE ${where.join(" AND ")}
    LIMIT 5;
  `;

  return db.prepare(sql).all(values);
}

function scoredRecommendationQuery(db, params, limit = 5) {
  const scoreParts = [];
  const values = [];

  if (params.first_name) {
    scoreParts.push("CASE WHEN p.first_name LIKE ? THEN 2 ELSE 0 END");
    values.push(`%${params.first_name}%`);
  }

  if (params.last_name) {
    scoreParts.push("CASE WHEN p.last_name LIKE ? THEN 3 ELSE 0 END");
    values.push(`%${params.last_name}%`);
  }

  if (params.speciality) {
    scoreParts.push("CASE WHEN p.speciality LIKE ? THEN 5 ELSE 0 END");
    values.push(`%${params.speciality}%`);
  }

  if (params.suburb) {
    scoreParts.push("CASE WHEN pr.suburb LIKE ? THEN 4 ELSE 0 END");
    values.push(`%${params.suburb}%`);
  }

  if (params.post_code) {
    scoreParts.push("CASE WHEN pr.post_code = ? THEN 3 ELSE 0 END");
    values.push(params.post_code);
  }

  if (scoreParts.length === 0) return [];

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

    ORDER BY score DESC
    LIMIT ${limit};
  `;

  return db.prepare(sql).all(values);
}
function searchWithRecommendation(db, params, limit = 5) {
  const exact = exactMatchQuery(db, params);

  if (exact.length > 0) {
    return { type: "exact", results: exact };
  }

  const recommended = scoredRecommendationQuery(db, params, limit);

  return { type: "recommended", results: recommended };
}
module.exports = searchWithRecommendation;