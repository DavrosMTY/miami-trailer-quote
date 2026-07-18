(function (root) {
  'use strict';
  const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
  const map = row => row && ({
    id: row.id, firstName: row.first_name, lastName: row.last_name, businessName: row.business_name,
    email: row.email, phone: row.phone, address: row.address, city: row.city, state: row.state,
    zipCode: row.zip_code, notes: row.notes, status: row.status, createdAt: row.created_at,
    updatedAt: row.updated_at, deletedAt: row.deleted_at, legacyPayload: row.legacy_payload_json ? JSON.parse(row.legacy_payload_json) : null
  });
  function createSqliteCustomerRepository(db) {
    return {
      async listCustomers() { return (await db.select('SELECT * FROM customers WHERE deleted_at IS NULL ORDER BY updated_at DESC')).map(map); },
      async getCustomerById(id) { return map((await db.select('SELECT * FROM customers WHERE id = $1', [id]))[0] || null); },
      async createCustomer(customer) {
        const now = new Date().toISOString();
        const row = { ...clone(customer), createdAt: customer.createdAt || now, updatedAt: customer.updatedAt || now };
        try {
          await db.execute('INSERT INTO customers (id, first_name, last_name, business_name, email, phone, address, city, state, zip_code, notes, status, created_at, updated_at, deleted_at, legacy_payload_json) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)', [row.id, row.firstName || '', row.lastName || '', row.businessName || '', row.email || '', row.phone || '', row.address || '', row.city || '', row.state || '', row.zipCode || '', row.notes || null, row.status || 'active', row.createdAt, row.updatedAt, row.deletedAt || null, row.legacyPayload == null ? null : JSON.stringify(row.legacyPayload)]);
          const record = await this.getCustomerById(row.id);
          return { ok: true, record, customer: record };
        } catch (error) {
          if (/unique|primary key/i.test(String(error))) return { ok: false, code: 'DUPLICATE_ID', error: 'Customer already exists.' };
          throw error;
        }
      },
      async updateCustomer(id, changes) {
        const existing = await this.getCustomerById(id);
        if (!existing) return { ok: false, code: 'RECORD_NOT_FOUND', error: 'Customer not found.' };
        const next = { ...existing, ...clone(changes), id, updatedAt: new Date().toISOString() };
        await db.execute('UPDATE customers SET first_name=$1,last_name=$2,business_name=$3,email=$4,phone=$5,address=$6,city=$7,state=$8,zip_code=$9,notes=$10,status=$11,updated_at=$12,deleted_at=$13,legacy_payload_json=$14 WHERE id=$15', [next.firstName || '', next.lastName || '', next.businessName || '', next.email || '', next.phone || '', next.address || '', next.city || '', next.state || '', next.zipCode || '', next.notes || null, next.status || 'active', next.updatedAt, next.deletedAt || null, next.legacyPayload == null ? null : JSON.stringify(next.legacyPayload), id]);
        const record = await this.getCustomerById(id);
        return { ok: true, record, customer: record };
      },
      async upsertCustomer(customer) { return (await this.getCustomerById(customer.id)) ? this.updateCustomer(customer.id, customer) : this.createCustomer(customer); },
      async deleteCustomer(id) {
        const result = await db.execute('UPDATE customers SET deleted_at=$1, updated_at=$1 WHERE id=$2 AND deleted_at IS NULL', [new Date().toISOString(), id]);
        return result.rowsAffected ? { ok: true } : { ok: false, code: 'RECORD_NOT_FOUND', error: 'Customer not found.' };
      },
      async restoreCustomer(id) { return this.updateCustomer(id, { deletedAt: null }); },
      async searchCustomers(criteria = {}) {
        const query = `%${String(criteria.query || '').trim()}%`;
        return (await db.select("SELECT * FROM customers WHERE deleted_at IS NULL AND (first_name || ' ' || last_name LIKE $1 COLLATE NOCASE OR business_name LIKE $1 COLLATE NOCASE OR email LIKE $1 COLLATE NOCASE OR phone LIKE $1) ORDER BY updated_at DESC", [query])).map(map);
      }
    };
  }
  root.createSqliteCustomerRepository = createSqliteCustomerRepository;
  if (typeof module !== 'undefined' && module.exports) module.exports = { createSqliteCustomerRepository };
})(typeof window !== 'undefined' ? window : globalThis);
