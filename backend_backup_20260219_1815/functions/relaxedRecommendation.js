const RELAX_ORDER = [
  "ahpra_no",
  "street_no",
  "street_name",
  "post_code",
  "suburb",
  "practice_name",
  "salutation",
  "first_name",
  "last_name",
  "speciality"
];



//street type abreviateion
const STREET_TYPE_MAP = {
  street: "st",
  st: "st",

  road: "rd",
  rd: "rd",

  avenue: "ave",
  ave: "ave",

  court: "ct",
  ct: "ct",

  drive: "dr",
  dr: "dr",

  boulevard: "blvd",
  blvd: "blvd",

  place: "pl",
  pl: "pl",

  terrace: "tce",
  tce: "tce"
};


//query
function recommendation(db, params, limit = 5) {
  const whereParts = [];
  const scoreParts = [];
  const values = [];

  // ---- Practitioner ----
  if (params.first_name) {
    whereParts.push("p.first_name LIKE ?");
    scoreParts.push("CASE WHEN p.first_name LIKE ? THEN 2 ELSE 0 END");
    values.push(`%${params.first_name}%`, `%${params.first_name}%`);
  }

  if (params.last_name) {
    whereParts.push("p.last_name LIKE ?");
    scoreParts.push("CASE WHEN p.last_name LIKE ? THEN 3 ELSE 0 END");
    values.push(`%${params.last_name}%`, `%${params.last_name}%`);
  }

  if (params.salutation) {
    whereParts.push("p.salutation LIKE ?");
    scoreParts.push("CASE WHEN p.salutation LIKE ? THEN 4 ELSE 0 END");
    values.push(`%${params.salutation}%`, `%${params.salutation}%`);
  }

  if (params.ahpra_no) {
    whereParts.push("p.ahpra LIKE ?");
    scoreParts.push("CASE WHEN p.ahpra_no LIKE ? THEN 1 ELSE 0 END");
    values.push(`%${params.ahpra_no}%`, `%${params.ahpra_no}%`);
  }

  if (params.speciality) {
    whereParts.push("p.speciality LIKE ?");
    scoreParts.push("CASE WHEN p.speciality LIKE ? THEN 1 ELSE 0 END");
    values.push(`%${params.speciality}%`, `%${params.speciality}%`);
  }

  // ---- Practice ----
  if (params.practice_name) {
    whereParts.push("pr.practice_name LIKE ?");
    scoreParts.push("CASE WHEN pr.practice_name LIKE ? THEN 1 ELSE 0 END");
    values.push(`%${params.practice_name}%`, `%${params.practice_name}%`);
  }

  if (params.street_name) {
    whereParts.push("pr.street_name LIKE ?");
    scoreParts.push("CASE WHEN pr.street_name LIKE ? THEN 3 ELSE 0 END");
    values.push(`%${params.street_name}%`, `%${params.street_name}%`);
  }

  if (params.street_no) {
    whereParts.push("pr.street_no = ?");
    scoreParts.push("CASE WHEN pr.street_no = ? THEN 3 ELSE 0 END");
    values.push(params.street_no, params.street_no);
  }

  if (params.suburb) {
    whereParts.push("pr.suburb LIKE ?");
    scoreParts.push("CASE WHEN pr.suburb LIKE ? THEN 2 ELSE 0 END");
    values.push(`%${params.suburb}%`, `%${params.suburb}%`);
  }

  if (params.post_code) {
    whereParts.push("pr.post_code = ?");
    scoreParts.push("CASE WHEN pr.post_code = ? THEN 2 ELSE 0 END");
    values.push(params.post_code, params.post_code);
  }

  if (whereParts.length === 0) return [];

  const sql = `
    SELECT
      p.prac_id,
      p.first_name,
      p.last_name,
      p.salutation,
      p.speciality,
      p.ahpra_no,

      pr.practice_id,
      pr.practice_name,
      pr.street_no,
      pr.street_name,
      pr.street_type,
      pr.suburb,
      pr.post_code,
      pr.phone_no,
      pr.practice_email,

      c.practitioner_email,
      c.practitioner_phone_no,

      (${scoreParts.join(" + ")}) AS score

    FROM contact_details c
    JOIN practitioner p ON p.prac_id = c.prac_id
    JOIN practice pr ON pr.practice_id = c.practice_id

    WHERE (${whereParts.join(" OR ")})

    ORDER BY score DESC
    LIMIT ${limit};
  `;

  return db.prepare(sql).all(values);
}

function relaxedRecommendation(db, params, limit = 5) {
  let activeParams = { ...params };

  // Try full query first
  let results = recommendation(db, activeParams, limit);
  if (results.length > 0) {
    return { usedParams: activeParams, results };
  }
  console.log(results.length)

  // Gradually remove params based on order
  for (const key of RELAX_ORDER) {
    if (activeParams[key]) {
      delete activeParams[key];

      results = recommendation(db, activeParams, limit);
      if (results.length > 0) {
        return { usedParams: activeParams, results };
      }
    }
  }

  return { usedParams: {}, results: [] };
};


module.exports =   relaxedRecommendation;

