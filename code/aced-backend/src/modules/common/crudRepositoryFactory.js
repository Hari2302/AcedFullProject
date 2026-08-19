const { pool, poolConnect } = require("../../config/db");

const createCrudRepository = ({
  tableName,
  idColumn,
  selectColumns,
  createColumns,
  updateColumns,
  softDeleteColumn = null,
  listFilter = null,
}) => {
  const selectList = selectColumns.join(", ");
  const hasModifiedDateColumn =
    updateColumns.includes("ModifiedDate") ||
    selectColumns.includes("ModifiedDate");

  const buildListWhere = () => {
    const filters = [];
    if (softDeleteColumn) filters.push(`${softDeleteColumn} = 1`);
    if (listFilter) filters.push(listFilter);
    return filters.length > 0 ? `WHERE ${filters.join(" AND ")}` : "";
  };

  const buildByIdWhere = () => {
    const filters = [`${idColumn} = @id`];
    if (softDeleteColumn) filters.push(`${softDeleteColumn} = 1`);
    return `WHERE ${filters.join(" AND ")}`;
  };

  const buildByIdWhereWithoutSoftDelete = () => `WHERE ${idColumn} = @id`;

  const findAll = async () => {
    await poolConnect;
    const query = `SELECT ${selectList} FROM ${tableName} ${buildListWhere()} ORDER BY ${idColumn} DESC`;
    const result = await pool.request().query(query);
    return result.recordset;
  };

  const findById = async (id) => {
    await poolConnect;
    const query = `SELECT ${selectList} FROM ${tableName} ${buildByIdWhere()}`;
    const result = await pool.request().input("id", id).query(query);
    return result.recordset[0] || null;
  };

  const findByIdIncludingInactive = async (id) => {
    await poolConnect;
    const query = `SELECT ${selectList} FROM ${tableName} ${buildByIdWhereWithoutSoftDelete()}`;
    const result = await pool.request().input("id", id).query(query);
    return result.recordset[0] || null;
  };

  const create = async (payload) => {
    await poolConnect;
    const request = pool.request();

    createColumns.forEach((column) => {
      request.input(column, payload[column] ?? null);
    });

    const insertColumns = createColumns.join(", ");
    const insertValues = createColumns.map((column) => `@${column}`).join(", ");

    const query = `
      INSERT INTO ${tableName} (${insertColumns})
      VALUES (${insertValues})
      SELECT CAST(SCOPE_IDENTITY() AS INT) AS id
    `;

    const identityResult = await request.query(query);
    const insertedId = identityResult.recordset[0]?.id;
    if (!insertedId) return null;
    return findByIdIncludingInactive(insertedId);
  };

  const update = async (id, payload) => {
    await poolConnect;
    const request = pool.request().input("id", id);

    const payloadColumns = updateColumns.filter(
      (column) =>
        column !== "ModifiedDate" &&
        Object.prototype.hasOwnProperty.call(payload, column),
    );
    if (payloadColumns.length === 0) {
      return null;
    }

    payloadColumns.forEach((column) => {
      request.input(column, payload[column]);
    });

    const setParts = payloadColumns.map((column) => `${column} = @${column}`);
    if (hasModifiedDateColumn) {
      setParts.push("ModifiedDate = GETDATE()");
    }
    const setClause = setParts.join(", ");
    const query = `
      UPDATE ${tableName}
      SET ${setClause}
      WHERE ${idColumn} = @id
    `;

    await request.query(query);
    return findByIdIncludingInactive(id);
  };

  const remove = async (id) => {
    await poolConnect;
    const request = pool.request().input("id", id);
    const existing = await findByIdIncludingInactive(id);
    if (!existing) return null;

    if (softDeleteColumn) {
      const modifiedDateClause = hasModifiedDateColumn
        ? ", ModifiedDate = GETDATE()"
        : "";
      const query = `
        UPDATE ${tableName}
        SET ${softDeleteColumn} = 0${modifiedDateClause}
        WHERE ${idColumn} = @id
      `;
      await request.query(query);
      return findByIdIncludingInactive(id);
    }

    const query = `
      DELETE FROM ${tableName}
      WHERE ${idColumn} = @id
    `;
    await request.query(query);
    return existing;
  };

  return { findAll, findById, create, update, remove };
};

module.exports = { createCrudRepository };
