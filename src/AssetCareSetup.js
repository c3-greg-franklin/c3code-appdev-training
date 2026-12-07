/*
 * JavaScript implementation of AssetCareSetup (loadSensorReadings lives in AssetCareSetup.py).
 */
var log = Logger.for('AssetCareSetup');

var EXPECTED_WORK_ORDERS = 1122;
var TEST_USERS = [
  {
    id: 'maria.lopez@example.com',
    firstName: 'Maria',
    lastName: 'Lopez',
    role: 'AssetCare.Role.Technician',
  },
  {
    id: 'assetcare.admin@example.com',
    firstName: 'AssetCare',
    lastName: 'Admin',
    role: 'AssetCare.Role.Admin',
  },
];

function run() {
  var report = ArrayType.ofStr().makeBuilder();

  var readings = AssetCareSetup.loadSensorReadings();
  report.add('AssetSensorReading: ' + readings + ' readings');

  var workOrders = AssetCareSetup.loadWorkOrders();
  report.add('WorkOrder: ' + workOrders + ' records');

  var normalized = AssetCareSetup.normalizeSensors();
  report.add('AssetSensorSeries: ' + normalized + ' of ' + AssetSensorSeries.fetchCount() + ' series normalized');

  var champion = AssetRiskModelVersion.fetch({ filter: Filter.eq('routeStatus', 'CHAMPION'), include: 'id', limit: 1 });
  if (champion.count === 0) {
    var version = AssetRiskService.train();
    AssetRiskService.promote(version.id);
    var scored = AssetRiskService.score();
    report.add('AssetRiskModel: trained and promoted ' + version.id + ' (AUC ' + version.auc + '), scored ' + scored.scoredAssets + ' assets');
  } else {
    report.add('AssetRiskModel: champion ' + champion.objs[0].id + ' already exists');
  }

  var users = AssetCareSetup.createTestUsers();
  report.add('Test users: ' + users.join(', '));
  return report.build();
}

function loadWorkOrders() {
  var before = WorkOrder.fetchCount();
  if (before >= EXPECTED_WORK_ORDERS) {
    log.info('WorkOrder already has {} records; skipping load', before);
    return before;
  }
  var collection = FileSourceCollection.forName('WorkOrdersFeed');
  var inboxUrl = collection.inboxUrl();
  // The CSV ships with the package; copy it into the collection's inbox (a managed file store), then process it.
  var content = C3.pkg().file('resource/data/work_orders.csv').readString();
  var fileUrl = inboxUrl + (inboxUrl.endsWith('/') ? '' : '/') + 'work_orders.csv';
  FileSystem.makeFile(fileUrl).writeString(content);
  log.info('Copied work_orders.csv to {}; processing WorkOrdersFeed', fileUrl);
  collection.process(DataIntegSpec.make({ process: true, synchronous: true }));

  // Processing is queued; wait (up to 3 minutes) for the records to land.
  var waited = 0;
  var count = WorkOrder.fetchCount();
  while (count < EXPECTED_WORK_ORDERS && waited < 180000) {
    Thread.sleep(5000);
    waited += 5000;
    count = WorkOrder.fetchCount();
  }
  log.info('WorkOrder count after load: {}', count);
  return count;
}

function normalizeSensors() {
  AssetSensorSeries.refreshNormalization(RefreshNormalizationSpec.make({ filter: 'true', sync: true, force: true }));
  var normalized = 0;
  AssetSensorSeries.fetchObjStream({ include: 'id' }).each(function (series) {
    if (series.isNormalized()) {
      normalized += 1;
    }
  });
  return normalized;
}

function createTestUsers() {
  // Every Role in metadata/Role gets a UserGroup of the same id; make sure they exist before adding members.
  UserGroup.upsertSeededGroups();
  var ids = ArrayType.ofStr().makeBuilder();
  TEST_USERS.forEach(function (spec) {
    var user = TestIdp.user(spec.id, false);
    if (!user) {
      TestIdp.createUser(spec.id, spec.firstName, spec.lastName, spec.id);
      user = User.forId(spec.id);
      log.info('Created test user {}', spec.id);
    }
    var inGroup = false;
    user.allGroups().forEach(function (group) {
      if (group.id === spec.role) {
        inGroup = true;
      }
    });
    if (!inGroup) {
      user.addToGroup(spec.role);
    }
    ids.add(spec.id);
  });
  return ids.build();
}

function status() {
  var dataAsOf = AssetCareConfig.inst().configValue('dataAsOf');
  var normalized = 0;
  AssetSensorSeries.fetchObjStream({ include: 'id' }).each(function (series) {
    if (series.isNormalized()) {
      normalized += 1;
    }
  });
  var champion = AssetRiskModelVersion.fetch({ filter: Filter.eq('routeStatus', 'CHAMPION'), include: 'id', limit: 1 });
  var testUsers = ArrayType.ofStr().makeBuilder();
  TEST_USERS.forEach(function (spec) {
    if (User.fetch({ filter: Filter.eq('id', spec.id), include: 'id' }).count > 0) {
      testUsers.add(spec.id);
    }
  });
  return AssetCareSetup.Status.make({
    sites: Site.fetchCount(),
    assets: Asset.fetchCount(),
    technicians: Technician.fetchCount(),
    workOrders: WorkOrder.fetchCount(),
    failureEvents: FailureEvent.fetchCount(),
    sensorSeries: AssetSensorSeries.fetchCount(),
    sensorReadings: AssetSensorReading.fetchCount(),
    normalizedSeries: normalized,
    riskScores: AssetRiskScore.fetchCount(),
    assetsWithCurrentScore: AssetRiskScore.fetchCount({ filter: Filter.eq('scoreDate', dataAsOf) }),
    championVersion: champion.count > 0 ? champion.objs[0].id : null,
    testUsers: testUsers.build(),
  });
}
