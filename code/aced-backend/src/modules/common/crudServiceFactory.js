const createCrudService = (repository) => {
  const list = () => repository.findAll();
  const getById = (id) => repository.findById(id);
  const create = (payload) => repository.create(payload);
  const update = (id, payload) => repository.update(id, payload);
  const remove = (id) => repository.remove(id);
  return { list, getById, create, update, remove };
};

module.exports = { createCrudService };
