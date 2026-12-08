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

var BOOTSTRAP_CRON_ID = 'assetcare-bootstrap';
var EXPECTED_SITES = 4;
var EXPECTED_SERIES = 48;

function run() {
  var report = ArrayType.ofStr().makeBuilder();

  // The platform loads data/ on first deployment; when run() is started by the bootstrap job right after a fresh
  // deployment that load may still be in progress. Wait for it (up to 4 minutes), otherwise try again next time.
  if (!waitForBaseData(240000)) {
    report.add('Base data not loaded yet (sites ' + Site.fetchCount() + '/' + EXPECTED_SITES + ', series ' +
      AssetSensorSeries.fetchCount() + '/' + EXPECTED_SERIES + '); will retry');
    return report.build();
  }

  var readings = AssetCareSetup.loadSensorReadings(false);
  report.add('AssetSensorReading: ' + readings + ' readings');

  var workOrders = AssetCareSetup.loadWorkOrders();
  report.add('WorkOrder: ' + workOrders + ' records');

  var normalized = AssetCareSetup.normalizeSensors(false);
  report.add('AssetSensorSeries: ' + normalized + ' of ' + AssetSensorSeries.fetchCount() + ' series normalized');

  var champion = AssetRiskModelVersion.fetch({ filter: Filter.eq('routeStatus', 'CHAMPION'), include: 'id', limit: 1 });
  if (champion.count === 0) {
    ensureBaseModels(false, 1).forEach(function (line) {
      report.add('AssetRiskModel: ' + line);
    });
    AssetRiskService.promote(BASE_MODEL_VERSION);
    var scored = AssetRiskService.score();
    report.add('AssetRiskModel: promoted ' + BASE_MODEL_VERSION + ', scored ' + scored.scoredAssets + ' assets');
  } else {
    report.add('AssetRiskModel: champion ' + champion.objs[0].id + ' already exists');
  }
  // The alternative base versions (CANDIDATE), trained after the champion so promoting v1 never touches them.
  ensureBaseModels(false).forEach(function (line) {
    report.add('AssetRiskModel: ' + line);
  });

  var users = AssetCareSetup.createTestUsers();
  report.add('Test users: ' + users.join(', '));

  // Everything is in place: the bootstrap job has done its work and can stop firing.
  var dataAsOf = AssetCareConfig.inst().configValue('dataAsOf');
  var complete =
    workOrders >= EXPECTED_WORK_ORDERS &&
    normalized === AssetSensorSeries.fetchCount() &&
    AssetRiskScore.fetchCount({ filter: Filter.eq('scoreDate', dataAsOf) }) >= EXPECTED_SERIES;
  if (complete && deactivateBootstrap()) {
    report.add('Set-up complete; bootstrap job paused');
  }
  return report.build();
}

/** True once the platform has loaded the data/ files (sites and sensor series headers are the last to matter). */
function waitForBaseData(maxWaitMs) {
  var waited = 0;
  while (Site.fetchCount() < EXPECTED_SITES || AssetSensorSeries.fetchCount() < EXPECTED_SERIES) {
    if (waited >= maxWaitMs) {
      return false;
    }
    Thread.sleep(10000);
    waited += 10000;
  }
  return true;
}

/**
 * Pauses the seeded bootstrap CronJob (keeps its schedule, stops it firing). Returns true when it was active before.
 * `CronJob.forId(BOOTSTRAP_CRON_ID).resume()` starts it again.
 */
function deactivateBootstrap() {
  var job = CronJob.fetch({ filter: Filter.eq('id', BOOTSTRAP_CRON_ID), include: 'id, inactive' });
  if (job.count === 0 || job.objs[0].inactive) {
    return false;
  }
  job.objs[0].pause();
  log.info('Bootstrap job {} paused: AssetCare is fully set up', BOOTSTRAP_CRON_ID);
  return true;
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

function normalizeSensors(force) {
  var countNormalized = function () {
    var n = 0;
    AssetSensorSeries.fetchObjStream({ include: 'id' }).each(function (series) {
      if (series.isNormalized()) {
        n += 1;
      }
    });
    return n;
  };
  var total = AssetSensorSeries.fetchCount();
  if (!force) {
    var already = countNormalized();
    if (already === total) {
      return already;
    }
  }
  AssetSensorSeries.refreshNormalization(RefreshNormalizationSpec.make({ filter: 'true', sync: true, force: true }));
  return countNormalized();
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
    candidateVersions: AssetRiskModelVersion.fetch({
      filter: Filter.eq('routeStatus', 'CANDIDATE'),
      include: 'id',
      order: 'ascending(versionNumber)',
      limit: 100,
    }).objs.map(function (v) {
      return v.id;
    }),
    testUsers: testUsers.build(),
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// Reset to base (the "Restart app" button)
// ---------------------------------------------------------------------------------------------------------------------

/** Entity types that belong to the base app. Anything else the package declares is training work and gets emptied. */
var BASE_ENTITY_TYPES = [
  'Site',
  'Asset',
  'Technician',
  'WorkOrder',
  'FailureEvent',
  'AssetSensorSeries',
  'AssetSensorReading',
  'AssetRiskScore',
  'AssetRiskModelVersion',
];
/** Base types loaded from `data/<Type>/` files: records not in the file are removed before re-loading. */
var DATA_FILE_TYPES = ['Site', 'Technician', 'Asset', 'FailureEvent', 'AssetSensorSeries'];
var BASE_MODEL_VERSION = 'asset-risk-v1';
/**
 * The model versions that ship with the base app, in training order (version numbers are sequential, so the order
 * fixes the ids). v1 is the CHAMPION; v2 and v3 are CANDIDATE alternatives with different regularization, so the
 * Model page has options to compare and promote. Training step 9 adds the next version (asset-risk-v4).
 */
var BASE_MODEL_VERSIONS = [
  { id: 'asset-risk-v1', notes: 'Base model: six features, L2 (C = 1.0)', options: null },
  {
    id: 'asset-risk-v2',
    notes: 'Alternative: strong L2 regularization (C = 0.001): smaller, steadier weights',
    options: { regularization: 0.001, penalty: 'l2' },
  },
  {
    id: 'asset-risk-v3',
    notes: 'Alternative: sparse L1 penalty (C = 0.002): weak features drop to a weight of 0',
    options: { regularization: 0.002, penalty: 'l1' },
  },
];
var BASE_MODEL_IDS = BASE_MODEL_VERSIONS.map(function (spec) {
  return spec.id;
});
var BASE_FEATURE_SETS = ['Asset#riskFeaturesV1', 'Asset#riskLabelV1'];

function resetToBase() {
  var report = ArrayType.ofStr().makeBuilder();
  var step = function (text) {
    log.info('resetToBase: {}', text);
    report.add(text);
  };

  // 1. Empty the entity types the training added.
  var extraTypes = trainingEntityTypes();
  extraTypes.forEach(function (typeName) {
    var removed = C3.type(typeName).removeAll({}, true);
    step('Removed ' + removed + ' ' + typeName + ' records (type added during the training)');
  });
  if (extraTypes.length === 0) {
    step('No entity types added during the training');
  }

  // 2. Base data.
  DATA_FILE_TYPES.forEach(function (typeName) {
    var removed = removeIdsNotIn(typeName, idsInCsv('data/' + typeName));
    if (removed > 0) {
      step('Removed ' + removed + ' ' + typeName + ' records that are not in the base data');
    }
  });
  C3.pkg().upsertAllSeed(true);
  step('Re-loaded the base data files (sites, assets, technicians, failures, sensor series)');
  step('Work orders: ' + restoreWorkOrders() + ' records restored from work_orders.csv');
  step('Sensor readings: ' + AssetCareSetup.loadSensorReadings(true) + ' re-loaded');
  step('Sensor series: ' + AssetCareSetup.normalizeSensors(true) + ' normalized');

  // 3. Model.
  resetModel().forEach(function (line) {
    step(line);
  });

  // 4. Preview users.
  step('Preview users: ' + AssetCareSetup.createTestUsers().join(', '));
  return report.build();
}

/** Entity types declared in this package's .c3typ files that are not in the base list (external source types skipped). */
function trainingEntityTypes() {
  var store = Pkg.Store.inst();
  var found = [];
  var urls = [];
  // `src/**/*.c3typ` only matches files in sub-folders, so list the top level separately.
  ['/src/*.c3typ', '/src/**/*.c3typ'].forEach(function (glob) {
    store.paths('meta://' + C3.pkg().name() + glob, false).forEach(function (path) {
      if (urls.indexOf(String(path)) < 0) urls.push(String(path));
    });
  });
  urls.forEach(function (path) {
    var text = readPkgFile(path);
    var re = /entity\s+type\s+([A-Za-z0-9_.]+)([^{]*)\{/g;
    var m;
    while ((m = re.exec(text)) !== null) {
      var name = m[1];
      var header = m[2];
      if (BASE_ENTITY_TYPES.indexOf(name) >= 0 || /\bExternal\b/.test(header) || found.indexOf(name) >= 0) {
        continue;
      }
      if (C3.type(name)) {
        found.push(name);
      }
    }
  });
  return found;
}

/** Reads a package file given its `meta://<pkg>/<path>` url (works from background actions too). */
function readPkgFile(url) {
  var prefix = 'meta://' + C3.pkg().name() + '/';
  return C3.pkg().file(String(url).substring(prefix.length)).readString();
}

/** The `id` column of every CSV file in a package folder. */
function idsInCsv(folder) {
  var ids = {};
  Pkg.Store.inst()
    .paths('meta://' + C3.pkg().name() + '/' + folder + '/*.csv', false)
    .forEach(function (path) {
      var rows = parseCsv(readPkgFile(path));
      rows.forEach(function (row) {
        ids[row.id] = true;
      });
    });
  return ids;
}

function removeIdsNotIn(typeName, keepIds) {
  var extra = [];
  C3.type(typeName)
    .fetchObjStream({ include: 'id' })
    .each(function (obj) {
      if (!keepIds[obj.id]) {
        extra.push(C3.type(typeName).make({ id: obj.id }));
      }
    });
  if (extra.length > 0) {
    C3.type(typeName).removeBatch(extra);
  }
  return extra.length;
}

/**
 * Restores the work orders from the packaged CMMS export through the same transform the pipeline uses
 * (SourceWorkOrder-WorkOrder), without waiting for the file queue: parse the CSV, `transformSource`, `upsertBatch`.
 */
function restoreWorkOrders() {
  var rows = parseCsv(C3.pkg().file('resource/data/work_orders.csv').readString());
  var keep = {};
  rows.forEach(function (row) {
    keep[row.WO_NUMBER] = true;
  });
  removeIdsNotIn('WorkOrder', keep);
  var date = function (value) {
    return value ? DateTime.fromString(value.length === 10 ? value + 'T00:00:00Z' : value) : null;
  };
  var total = 0;
  for (var i = 0; i < rows.length; i += 500) {
    var sources = rows.slice(i, i + 500).map(function (r) {
      return SourceWorkOrder.make({
        woNumber: r.WO_NUMBER,
        assetId: r.ASSET_ID,
        woType: r.WO_TYPE,
        priority: Number(r.PRIORITY),
        status: r.STATUS,
        openedAt: date(r.OPENED_AT),
        closedAt: date(r.CLOSED_AT),
        dueDate: date(r.DUE_DATE),
        techId: r.TECH_ID,
        description: r.DESCRIPTION,
        laborHrs: r.LABOR_HRS === '' ? null : Number(r.LABOR_HRS),
      });
    });
    var result = SourceWorkOrder.transformSource(sources, SourceTransformSpec.make({ doNotThrowError: false }));
    WorkOrder.upsertBatch(result.objs);
    total += result.objs.length;
  }
  return total;
}

function resetModel() {
  var lines = [];
  // Version cards and their MlModels (registered + trained), except the base versions.
  var keepModels = {};
  AssetRiskModelVersion.fetchObjStream({ include: 'id, model.id' }).each(function (card) {
    if (BASE_MODEL_IDS.indexOf(card.id) >= 0 && card.model) {
      keepModels[card.id] = true;
      keepModels[card.model.id] = true;
      return;
    }
    removeVersion(card);
    lines.push('Removed model version ' + card.id);
  });
  // Any other model of the project (for example one trained by hand during the training).
  MlModel.fetch({ filter: Filter.eq('project.id', 'AssetRiskModel'), include: 'id', limit: 1000 }).objs.forEach(
    function (m) {
      if (!keepModels[m.id]) {
        removeModel(m.id);
        lines.push('Removed model ' + m.id);
      }
    }
  );
  // Feature sets added during the training.
  Feature.Set.fetch({ filter: "startsWith(id, 'Asset#')", include: 'id', limit: 1000 }).objs.forEach(function (fs) {
    if (BASE_FEATURE_SETS.indexOf(fs.id) < 0) {
      fs.remove();
      lines.push('Removed feature set ' + fs.id);
    }
  });
  AssetRiskFeatures.ensureFeatureSets();

  ensureBaseModels(true).forEach(function (line) {
    lines.push(line);
  });
  AssetRiskService.promote(BASE_MODEL_VERSION);
  // Promoting retires only the outgoing champion; put every other base version back to CANDIDATE.
  resetAlternativesToCandidate().forEach(function (line) {
    lines.push(line);
  });
  lines.push(BASE_MODEL_VERSION + ' is CHAMPION; ' + BASE_MODEL_IDS.slice(1).join(', ') + ' are CANDIDATE');

  var removedScores = AssetRiskScore.removeAll({}, true);
  var scored = AssetRiskService.score();
  lines.push(
    'Risk scores: removed ' + removedScores + ', wrote ' + scored.rowsWritten + ' (' + scored.highCount + ' High, ' +
      scored.mediumCount + ' Medium, ' + scored.lowCount + ' Low)'
  );
  return lines;
}

function removeModel(modelId) {
  MlModel.Route.fetch({ filter: Filter.eq('model.id', modelId), include: 'id', limit: 100 }).objs.forEach(function (r) {
    r.remove();
  });
  var model = MlModel.fetch({ filter: Filter.eq('id', modelId), include: 'id' }).objs[0];
  if (model) model.remove();
}

/** Removes a version card with its registered and trained MlModels and their routes. */
function removeVersion(card) {
  [card.model ? card.model.id : null, card.id].forEach(function (modelId) {
    if (modelId) removeModel(modelId);
  });
  AssetRiskModelVersion.make({ id: card.id }).remove();
}

/**
 * Trains the {@link BASE_MODEL_VERSIONS} that are missing (a card without a trained model counts as missing).
 *
 * Version numbers are sequential, so a missing version can only be trained with its own id when every version before
 * it exists and nothing after it does. With `allowRemoval` (resetToBase, where non-base versions are already gone) the
 * base versions after the first missing one are removed and retrained in order; without it (run) the step is skipped
 * with a message when the numbering no longer lines up, for example when a workspace trained its own v2 first.
 *
 * @param allowRemoval may remove base versions after the first missing one so they can be retrained in order
 * @param limit train at most this many base versions (counting from v1); all of them when omitted
 * @return one line per version trained or skipped
 */
function ensureBaseModels(allowRemoval, limit) {
  var lines = [];
  var specs = BASE_MODEL_VERSIONS.slice(0, limit || BASE_MODEL_VERSIONS.length);
  var cards = {};
  var maxNumber = 0;
  AssetRiskModelVersion.fetchObjStream({ include: 'id, versionNumber, model.id' }).each(function (card) {
    cards[card.id] = card;
    if (card.versionNumber > maxNumber) maxNumber = card.versionNumber;
  });
  var firstMissing = -1;
  specs.forEach(function (spec, i) {
    if (firstMissing < 0 && !(cards[spec.id] && cards[spec.id].model)) firstMissing = i;
  });
  if (firstMissing < 0) return lines;

  if (allowRemoval) {
    BASE_MODEL_VERSIONS.slice(firstMissing).forEach(function (spec) {
      if (cards[spec.id]) {
        removeVersion(cards[spec.id]);
        lines.push('Removed ' + spec.id + ' so the base versions can be retrained in order');
      }
    });
  } else if (maxNumber !== firstMissing) {
    lines.push(
      'Did not train ' + specs.slice(firstMissing).map(function (s) {
        return s.id;
      }).join(', ') + ': version ' + maxNumber + ' already exists, so the ids would not line up (use resetToBase)'
    );
    return lines;
  }

  specs.slice(firstMissing).forEach(function (spec) {
    var options = spec.options ? AssetRiskService.TrainOptions.make(spec.options) : null;
    var trained = AssetRiskService.train(spec.notes, options);
    lines.push('Trained ' + trained.id + ' (AUC ' + Math.round(trained.auc * 1000) / 1000 + ', ' + trained.routeStatus + ')');
  });
  return lines;
}

/** Sets every base version other than the champion back to CANDIDATE (route and card). */
function resetAlternativesToCandidate() {
  var lines = [];
  BASE_MODEL_VERSIONS.slice(1).forEach(function (spec) {
    var card = AssetRiskModelVersion.fetch({ filter: Filter.eq('id', spec.id), include: 'id, model.id, routeStatus' })
      .objs[0];
    if (!card || !card.model) return;
    MlModel.Route.fetch({ filter: Filter.eq('model.id', card.model.id), include: 'id, status', limit: 10 }).objs.forEach(
      function (route) {
        if (!route.status || route.status.label !== 'CANDIDATE') {
          route.updateStatus('CANDIDATE');
          lines.push(spec.id + ' route set back to CANDIDATE');
        }
      }
    );
    if (card.routeStatus !== 'CANDIDATE') {
      AssetRiskModelVersion.make({ id: spec.id, routeStatus: 'CANDIDATE' }).merge();
    }
  });
  return lines;
}

/** Minimal CSV reader (header row, double-quoted fields with "" escapes). Returns one object per row. */
function parseCsv(text) {
  var lines = text.replace(/\r/g, '').split('\n').filter(function (l) {
    return l.length > 0;
  });
  var split = function (line) {
    var out = [];
    var cur = '';
    var quoted = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      if (quoted) {
        if (ch === '"' && line.charAt(i + 1) === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          quoted = false;
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        quoted = true;
      } else if (ch === ',') {
        out.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  };
  var header = split(lines[0]);
  return lines.slice(1).map(function (line) {
    var cells = split(line);
    var row = {};
    header.forEach(function (h, i) {
      row[h] = cells[i] === undefined ? '' : cells[i];
    });
    return row;
  });
}
