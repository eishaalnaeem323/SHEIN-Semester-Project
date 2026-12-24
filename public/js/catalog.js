// Express supplies the catalog through the escaped data attribute in the shared header.
const catalog = JSON.parse(document.body.dataset.products);
const byProductId = id => catalog.find(product => product.id === Number(id));
