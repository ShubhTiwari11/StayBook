const APPROVED_DATABASES = new Map([
  ['development', 'staybook_dev'],
  ['test', 'staybook_test'],
]);

// Accept one loopback host and an explicit database. Reject URI options,
// credentials, and host lists so they cannot change the approved target.
const LOCAL_MONGO_URI = /^mongodb:\/\/(127\.0\.0\.1|localhost|\[::1\])(?::([0-9]{1,5}))?\/([a-z_]+)$/;

function approvedSeedTarget({ nodeEnv, mongoUri, args }) {
  const database = APPROVED_DATABASES.get(nodeEnv);
  if (!database) {
    throw new Error('Seeding requires NODE_ENV=development or NODE_ENV=test.');
  }

  const match = LOCAL_MONGO_URI.exec(mongoUri);
  if (!match || match[0] !== mongoUri) {
    throw new Error('Seeding requires a single loopback MongoDB host and no credentials or URI options.');
  }

  const [, host, port, databaseName] = match;
  if (databaseName !== database || (port && (Number(port) < 1 || Number(port) > 65535))) {
    throw new Error(`Seeding requires a valid local MongoDB address for the approved ${database} database.`);
  }

  if (args.length !== 1 || args[0] !== `--confirm-reset=${database}`) {
    throw new Error(`Seeding deletes existing records. To confirm, run npm run seed -- --confirm-reset=${database}`);
  }

  // Use a literal loopback address and disable replica set discovery so the
  // driver cannot follow the seed connection to another host.
  const address = host === 'localhost' ? '127.0.0.1' : host;
  return {
    database,
    uri: `mongodb://${address}:${port ? Number(port) : 27017}/${database}?directConnection=true`,
  };
}

module.exports = approvedSeedTarget;
