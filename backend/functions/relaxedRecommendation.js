/**
 * Relaxed recommendation search.
 *
 * Optional filter params (added in v2):
 *   options.exclude_prac_id  – integer, exclude a specific practitioner from results
 *   options.searchable_only  – boolean, when true only return contact_details rows
 *                              where is_searchable=true OR firebase_uid IS NULL (legacy)
 */

// Maps canonical/display specialty names to all DB-stored variants that should score as a match.
// Keys cover both the resolved term (e.g. "Dentist") and display values (e.g. "General Dentistry").
const SPECIALITY_ALIASES = {
  "Dentist":              ["Dentist", "Dentistry", "General Dentistry", "Dental", "Dentist / Medical Doctor"],
  "General Practitioner": ["General Practitioner", "General Practice", "GP"],
  "Cardiologist":         ["Cardiologist", "Cardiology"],
  "Dermatologist":        ["Dermatologist", "Dermatology"],
  "Endodontist":          ["Endodontist", "Endodontics"],
  "Neurologist":          ["Neurologist", "Neurology"],
  "Oncologist":           ["Oncologist", "Oncology"],
  "Ophthalmologist":      ["Ophthalmologist", "Ophthalmology"],
  "Optometrist":          ["Optometrist", "Optometry"],
  "Oral Surgeon":         ["Oral Surgeon", "Oral Surgery"],
  "Orthodontist":         ["Orthodontist", "Orthodontics"],
  "Orthopaedic Surgeon":  ["Orthopaedic Surgeon", "Orthopaedics"],
  "Paediatric Dentist":   ["Paediatric Dentist", "Paediatric Dentistry"],
  "Periodontist":         ["Periodontist", "Periodontics"],
  "Physiotherapist":      ["Physiotherapist", "Physiotherapy"],
  "Podiatrist":           ["Podiatrist", "Podiatry"],
};

// Flat lookup: any alias or display value (lowercased) → full alias array for that group.
const SPECIALITY_LOOKUP = {};
for (const [key, aliases] of Object.entries(SPECIALITY_ALIASES)) {
  const allTerms = [key, ...aliases];
  for (const term of allTerms) {
    SPECIALITY_LOOKUP[term.toLowerCase()] = aliases;
  }
}

// Given whatever specialty string the caller sends, return the full alias array to match against.
function resolveSpecialityAliases(speciality) {
  if (!speciality) return null;
  return SPECIALITY_LOOKUP[speciality.toLowerCase()] || [speciality];
}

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
  // Speciality and suburb are intentionally excluded from exact match conditions —
  // they only affect ranking in the scored query, not inclusion here.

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
    SELECT
      p.prac_id,
      p.salutation,
      p.first_name,
      p.last_name,
      p.speciality,
      p.ahpra_no,
      pr.practice_id,
      pr.practice_name,
      pr.suburb,
      pr.state,
      pr.post_code
    FROM contact_details c
    JOIN practitioner p ON p.prac_id = c.prac_id
    JOIN practice pr ON pr.practice_id = c.practice_id
    WHERE ${where.join(" AND ")}
    LIMIT 4
  `;

  const result = await db.query(sql, values);
  return result.rows;
}

async function scoredRecommendationQuery(db, params, limit = 5, options = {}) {
  const scoreParts = [];
  const values = [];
  let i = 1;

  // Track param indices for the full-name bonus
  let firstNameIdx = null;
  let lastNameIdx = null;

  if (params.first_name) {
    firstNameIdx = i;
    scoreParts.push(`CASE WHEN p.first_name ILIKE $${i++} THEN 10 ELSE 0 END`);
    values.push(`%${params.first_name}%`);
  }
  if (params.last_name) {
    lastNameIdx = i;
    scoreParts.push(`CASE WHEN p.last_name ILIKE $${i++} THEN 15 ELSE 0 END`);
    values.push(`%${params.last_name}%`);
  }
  // Bonus when both first AND last name match — makes full-name matches always rank highest
  if (firstNameIdx !== null && lastNameIdx !== null) {
    scoreParts.push(`CASE WHEN p.first_name ILIKE $${firstNameIdx} AND p.last_name ILIKE $${lastNameIdx} THEN 20 ELSE 0 END`);
  }
  if (params.speciality) {
    const aliases = resolveSpecialityAliases(params.speciality);
    const conditions = aliases.map(() => `p.speciality ILIKE $${i++}`);
    scoreParts.push(`CASE WHEN (${conditions.join(" OR ")}) THEN 2 ELSE 0 END`);
    aliases.forEach(alias => values.push(`%${alias}%`));
  }
  if (params.suburb) {
    scoreParts.push(`CASE WHEN pr.suburb ILIKE $${i++} THEN 3 ELSE 0 END`);
    values.push(`%${params.suburb}%`);
  }
  if (params.post_code) {
    scoreParts.push(`CASE WHEN pr.post_code = $${i++} THEN 2 ELSE 0 END`);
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
  if (options.exclude_prac_ids && options.exclude_prac_ids.length > 0) {
    extraWhere.push(`p.prac_id != ALL($${i++}::int[])`);
    values.push(options.exclude_prac_ids);
  }
  const whereClause = extraWhere.length > 0 ? `WHERE ${extraWhere.join(" AND ")}` : "";

  const sql = `
    SELECT * FROM (
      SELECT
        p.prac_id,
        p.salutation,
        p.first_name,
        p.last_name,
        p.speciality,
        p.ahpra_no,
        pr.practice_id,
        pr.practice_name,
        pr.suburb,
        pr.state,
        pr.post_code,
        (${scoreParts.join(" + ")}) AS score
      FROM contact_details c
      JOIN practitioner p ON p.prac_id = c.prac_id
      JOIN practice pr ON pr.practice_id = c.practice_id
      ${whereClause}
    ) sub
    WHERE score > 0
    ORDER BY score DESC
    LIMIT ${parseInt(limit)}
  `;

  const result = await db.query(sql, values);
  return result.rows;
}

async function searchWithRecommendation(db, params, limit = 5, options = {}) {
  const MAX_RESULTS = 4;

  const exact = await exactMatchQuery(db, params, options);

  const remainingSlots = MAX_RESULTS - exact.length;
  let scored = [];
  if (remainingSlots > 0) {
    const exactPracIds = exact.map(r => r.prac_id);
    const scoredOptions = { ...options, exclude_prac_ids: exactPracIds };
    scored = await scoredRecommendationQuery(db, params, remainingSlots, scoredOptions);
  }

  return {
    type: exact.length > 0 ? "exact" : "recommended",
    results: [...exact, ...scored],
  };
}

module.exports = searchWithRecommendation;
