/**
 * Neuroaventura: Session State & Circuit Progression Manager
 * Controla la identidad del explorador (nombre y apellidos separados para la app docente,
 * mostrando solo el primer nombre en estaciones), registro multiusuario persistente por dispositivo,
 * modos de dificultad, último nivel alcanzado y el circuito cerrado (1 -> 2 -> 3 -> 4).
 */

(function (root, factory) {
  const mod = factory();
  if (typeof exports === 'object' && typeof module !== 'undefined') {
    module.exports = mod;
  }
  if (root) {
    root.SessionState = mod;
    if (!root.sessionState) {
      root.sessionState = new mod();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function () {

  function normalizeSpace(str) {
    return String(str || '').replace(/\s+/g, ' ').trim();
  }

  function extractIdentityFields({ firstName, lastName, name } = {}) {
    const cleanFirst = normalizeSpace(firstName !== undefined ? firstName : name).slice(0, 20);
    const cleanLast = normalizeSpace(lastName).slice(0, 30);
    const fullName = [cleanFirst, cleanLast].filter(Boolean).join(' ');
    return {
      firstName: cleanFirst,
      lastName: cleanLast,
      fullName,
      name: fullName
    };
  }

  class SessionState {
    constructor() {
      // Perfiles anónimos base (usados antes de registrar un niño en el dispositivo)
      this.students = [
        { id: 'NINO_01', name: 'Explorador Ballena', firstName: 'Explorador', lastName: '', fullName: 'Explorador Ballena', avatar: '🐋', title: 'Guardián del Mar', color: '#0284c7' },
        { id: 'NINO_02', name: 'Guardiana Tucán', firstName: 'Guardiana', lastName: '', fullName: 'Guardiana Tucán', avatar: '🦜', title: 'Vigía del Viento', color: '#10b981' },
        { id: 'NINO_03', name: 'Vigía Tortuga', firstName: 'Vigía', lastName: '', fullName: 'Vigía Tortuga', avatar: '🐢', title: 'Guardián de Arrecife', color: '#f59e0b' },
        { id: 'NINO_04', name: 'Capitana Delfín', firstName: 'Capitana', lastName: '', fullName: 'Capitana Delfín', avatar: '🐬', title: 'Líder de Olas', color: '#8b5cf6' },
        { id: 'NINO_05', name: 'Rastreador Jaguar', firstName: 'Rastreador', lastName: '', fullName: 'Rastreador Jaguar', avatar: '🐆', title: 'Explorador Costero', color: '#ec4899' },
        { id: 'NINO_06', name: 'Amigo Perezoso', firstName: 'Amigo', lastName: '', fullName: 'Amigo Perezoso', avatar: '🦥', title: 'Vigía de Copas', color: '#14b8a6' }
      ];

      this._deviceUsersKey = 'neuroaventura_device_users_v1';
      this._activeDeviceUserIdKey = 'neuroaventura_active_device_user_id_v1';

      this.currentStudent = this.students[0];
      try {
        if (typeof localStorage !== 'undefined') {
          this._migrateLegacyDeviceProfile();
          const deviceUsers = this.getDeviceUsers();
          const activeUserId = localStorage.getItem(this._activeDeviceUserIdKey);
          const activeDeviceUser = deviceUsers.find((u) => u.id === activeUserId) || deviceUsers[deviceUsers.length - 1];
          if (activeDeviceUser) {
            this.currentStudent = this._normalizeStudentRecord(activeDeviceUser);
          } else {
            const selectedId = localStorage.getItem('neuroaventura_selected_profile');
            const selectedProfile = this.students.find((student) => student.id === selectedId);
            if (selectedProfile) this.currentStudent = selectedProfile;
          }
        }
      } catch (e) {
        console.warn('[SessionState] No se pudo recuperar el perfil seleccionado:', e);
      }

      this.resetProgressState();
      this.loadPersistedState(this.currentStudent.id);
      this.ensureSessionId();
    }

    get currentProfile() {
      return this.currentStudent;
    }

    _normalizeStudentRecord(raw) {
      if (!raw || typeof raw !== 'object') return this.students[0];
      const fields = extractIdentityFields({
        firstName: raw.firstName,
        lastName: raw.lastName,
        name: raw.name || raw.fullName
      });
      return {
        ...raw,
        firstName: fields.firstName || raw.name || 'Explorador',
        lastName: fields.lastName,
        fullName: fields.fullName || raw.name || 'Explorador',
        name: fields.fullName || raw.name || 'Explorador',
        avatar: raw.avatar || '🐋',
        color: raw.color || '#0284c7'
      };
    }

    getFirstName(student = this.currentStudent) {
      const target = student || this.currentStudent;
      const base = normalizeSpace(target?.firstName || target?.name || 'Explorador');
      return base ? base.split(' ')[0] : 'Explorador';
    }

    resetProgressState() {
      this.totalStars = 0;
      this.rank = 'Explorador Inicial';
      this.sessionId = null;
      this.sessionDateKey = new Date().toISOString().slice(0, 10);
      this.difficultyModes = { station1: 'normal', station2: 'normal', station3: 'normal', station4: 'normal' };
      this.difficultyHistory = [];

      // Circuito Cerrado Progresivo Obligatorio (1 ➔ 2 ➔ 3 ➔ 4)
      this.circuit = {
        order: [1, 2, 3, 4],
        unlocked: [1],
        completed: false
      };

      this.metrics = {
        game1_cpt: {
          completed: false,
          hits: 0,
          commissions: 0,
          omissions: 0,
          reactionTimes: [],
          meanTR: 0,
          score: 0,
          starsWon: 0,
          photos: [],
          lastLevel: 1,
          levels: {}
        },
        game2_animals: {
          completed: false,
          roundsWon: 0,
          totalScore: 0,
          starsWon: 0,
          maxSpan: 0,
          lastLevel: 1,
          levels: {}
        },
        game3_rescue: {
          completed: false,
          totalScore: 0,
          starsWon: 0,
          successfulStops: 0,
          commissions: 0,
          anticipations: 0,
          meanSSD: 0,
          lastLevel: 1,
          levels: {}
        },
        game4_aquarium: {
          completed: false,
          totalScore: 0,
          starsWon: 0,
          welfare: 100,
          updatingErrors: 0,
          repetitions: 0,
          lastLevel: 1,
          phases: {}
        }
      };
    }

    ensureSessionId() {
      const todayKey = new Date().toISOString().slice(0, 10);
      if (this.sessionDateKey && this.sessionDateKey !== todayKey) {
        this.sessionId = null;
      }
      if (!this.sessionId) {
        const ts = Date.now().toString(36);
        const rnd = Math.random().toString(36).substring(2, 7);
        this.sessionDateKey = todayKey;
        this.sessionId = `SES_${this.currentStudent.id}_${todayKey}_${ts}_${rnd}`;
      }
      return this.sessionId;
    }

    getStationDifficultyMode(stationNum) {
      const key = `station${Number(stationNum) || 1}`;
      return (this.difficultyModes && this.difficultyModes[key]) || 'normal';
    }

    setStationDifficultyMode(stationNum, mode, meta = {}) {
      const sNum = Number(stationNum) || 1;
      const key = `station${sNum}`;
      if (!this.difficultyModes) {
        this.difficultyModes = { station1: 'normal', station2: 'normal', station3: 'normal', station4: 'normal' };
      }
      const prevMode = this.difficultyModes[key] || 'normal';
      const normalizedMode = ['normal', 'avanzada', 'superior'].includes(String(mode || '').toLowerCase())
        ? String(mode).toLowerCase()
        : 'normal';
      this.difficultyModes[key] = normalizedMode;
      if (!Array.isArray(this.difficultyHistory)) this.difficultyHistory = [];
      this.difficultyHistory.push({
        timestampIso: new Date().toISOString(),
        sessionId: this.ensureSessionId(),
        station: sNum,
        previousMode: prevMode,
        newMode: normalizedMode,
        direction: meta.direction || 'SAME',
        changeType: meta.changeType || 'MODE_CHANGE',
        level: meta.level ?? null,
        changedParams: meta.changedParams || null
      });
      if (this.difficultyHistory.length > 120) {
        this.difficultyHistory = this.difficultyHistory.slice(-120);
      }
      this.savePersistedState();
      return normalizedMode;
    }

    _stationMetricKey(stationNum) {
      const num = Number(stationNum) || 1;
      if (num === 2) return 'game2_animals';
      if (num === 3) return 'game3_rescue';
      if (num === 4) return 'game4_aquarium';
      return 'game1_cpt';
    }

    getStationLastLevel(stationNum) {
      const num = Number(stationNum) || 1;
      const maxLvl = num === 1 ? 5 : 3;
      const key = this._stationMetricKey(num);
      const bucket = this.metrics?.[key] || {};
      const raw = Number(bucket.lastLevel ?? bucket.currentLevel ?? 1);
      if (!Number.isFinite(raw) || raw < 1) return 1;
      return Math.min(maxLvl, Math.round(raw));
    }

    setStationLastLevel(stationNum, level) {
      const num = Number(stationNum) || 1;
      const maxLvl = num === 1 ? 5 : 3;
      const clamped = Math.max(1, Math.min(maxLvl, Math.round(Number(level) || 1)));
      const key = this._stationMetricKey(num);
      if (!this.metrics) this.metrics = {};
      if (!this.metrics[key]) this.metrics[key] = {};
      this.metrics[key].lastLevel = clamped;
      this.savePersistedState();
      return clamped;
    }

    getStateKey(studentId) {
      return `neuroaventura_session_state_${studentId}`;
    }

    loadPersistedState(studentId) {
      try {
        if (typeof localStorage !== 'undefined') {
          const targetId = studentId || this.currentStudent.id;
          let saved = localStorage.getItem(this.getStateKey(targetId));

          if (!saved) {
            const legacy = localStorage.getItem('neuroaventura_session_state');
            if (legacy) {
              const legacyData = JSON.parse(legacy);
              if (legacyData.currentStudent && legacyData.currentStudent.id === targetId) {
                saved = legacy;
                localStorage.setItem(this.getStateKey(targetId), legacy);
              }
            }
          }

          if (saved) {
            const data = JSON.parse(saved);
            const deviceMatch = this.getDeviceUsers().find((u) => u.id === targetId);
            const canonicalProfile = this.students.find((student) => student.id === targetId);
            if (deviceMatch) this.currentStudent = this._normalizeStudentRecord(deviceMatch);
            else if (canonicalProfile) this.currentStudent = canonicalProfile;
            if (data.totalStars !== undefined) this.totalStars = data.totalStars;
            if (data.circuit) this.circuit = data.circuit;
            if (data.metrics) this.metrics = data.metrics;
            if (data.sessionId) this.sessionId = data.sessionId;
            if (data.sessionDateKey) this.sessionDateKey = data.sessionDateKey;
            if (data.difficultyModes) this.difficultyModes = { ...this.difficultyModes, ...data.difficultyModes };
            if (Array.isArray(data.difficultyHistory)) this.difficultyHistory = data.difficultyHistory;
          }
        }
      } catch (e) {
        console.warn('[SessionState] Error cargando estado persistido:', e);
      }
    }

    savePersistedState() {
      try {
        this.ensureSessionId();
        const payload = {
          currentStudent: this.currentStudent,
          totalStars: this.totalStars,
          circuit: this.circuit,
          metrics: this.metrics,
          sessionId: this.sessionId,
          sessionDateKey: this.sessionDateKey,
          difficultyModes: this.difficultyModes,
          difficultyHistory: this.difficultyHistory,
          timestamp: new Date().toISOString()
        };
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(this.getStateKey(this.currentStudent.id), JSON.stringify(payload));
          localStorage.setItem('neuroaventura_selected_profile', this.currentStudent.id);
        }

        if (typeof window !== 'undefined' && window.StorageRepository && typeof window.StorageRepository.saveSession === 'function') {
          window.StorageRepository.saveSession({
            sessionId: this.sessionId,
            anonChildId: this.currentStudent.id,
            studentProfile: {
              id: this.currentStudent.id,
              firstName: this.currentStudent.firstName || this.getFirstName(this.currentStudent),
              lastName: this.currentStudent.lastName || '',
              fullName: this.currentStudent.fullName || this.currentStudent.name,
              name: this.currentStudent.fullName || this.currentStudent.name,
              avatar: this.currentStudent.avatar || '🐋',
              color: this.currentStudent.color || '#0284c7'
            },
            totalStars: this.totalStars,
            circuit: this.circuit,
            difficultyModes: this.difficultyModes,
            updatedAt: new Date().toISOString()
          });
        }
      } catch (e) {
        console.warn('[SessionState] Error guardando estado:', e);
      }
    }

    _migrateLegacyDeviceProfile() {
      try {
        if (typeof localStorage === 'undefined') return;
        const existingRaw = localStorage.getItem(this._deviceUsersKey);
        if (existingRaw) return;
        const legacyRaw = localStorage.getItem('neuroaventura_device_profile_v1');
        if (!legacyRaw) return;
        const parsed = JSON.parse(legacyRaw);
        const fields = extractIdentityFields({
          firstName: parsed?.firstName,
          lastName: parsed?.lastName,
          name: parsed?.name
        });
        if (!fields.fullName) return;
        const migrated = [{
          id: 'device_player',
          ...fields,
          avatar: parsed.avatar || '🐋',
          title: 'Guardián de la Isla',
          color: '#0284c7',
          createdAt: parsed.updatedAt || new Date().toISOString(),
          lastActiveAt: parsed.updatedAt || new Date().toISOString()
        }];
        localStorage.setItem(this._deviceUsersKey, JSON.stringify(migrated));
        localStorage.setItem(this._activeDeviceUserIdKey, 'device_player');
      } catch (_) {}
    }

    getDeviceUsers() {
      try {
        if (typeof localStorage === 'undefined') return [];
        const raw = localStorage.getItem(this._deviceUsersKey);
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr.map((u) => this._normalizeStudentRecord(u)) : [];
      } catch (_) {
        return [];
      }
    }

    _saveDeviceUsers(users) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(this._deviceUsersKey, JSON.stringify(Array.isArray(users) ? users : []));
        }
      } catch (_) {}
    }

    hasRegisteredDeviceUser() {
      return this.getDeviceUsers().length > 0;
    }

    isDuplicateDeviceUserName(nameOrFirst, lastNameOrExclude = '', maybeExcludeId = null) {
      let fullCandidate = '';
      let excludeUserId = null;
      if (maybeExcludeId !== null || (typeof lastNameOrExclude === 'string' && !lastNameOrExclude.startsWith('USR_') && lastNameOrExclude !== 'device_player')) {
        // Llamada con (firstName, lastName, excludeId)
        const fields = extractIdentityFields({ firstName: nameOrFirst, lastName: lastNameOrExclude });
        fullCandidate = fields.fullName.toLowerCase();
        excludeUserId = maybeExcludeId;
      } else {
        // Llamada clásica con (fullName, excludeId)
        fullCandidate = normalizeSpace(nameOrFirst).toLowerCase();
        excludeUserId = lastNameOrExclude || null;
      }
      if (!fullCandidate) return false;
      return this.getDeviceUsers().some((u) => {
        if (!u || u.id === excludeUserId) return false;
        const existingFull = normalizeSpace(u.fullName || u.name).toLowerCase();
        return existingFull === fullCandidate;
      });
    }

    registerDeviceUser({ firstName, lastName, name, avatar } = {}) {
      const fields = extractIdentityFields({ firstName, lastName, name });
      if (!fields.firstName) {
        return { ok: false, error: 'EMPTY_NAME' };
      }
      if (this.isDuplicateDeviceUserName(fields.fullName, null)) {
        return { ok: false, error: 'DUPLICATE_NAME' };
      }
      const cleanAvatar = (typeof avatar === 'string' && avatar.trim()) ? avatar.trim() : '🐋';
      const nowIso = new Date().toISOString();
      const newUser = {
        id: `USR_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        ...fields,
        avatar: cleanAvatar,
        title: 'Guardián de la Isla',
        color: '#0284c7',
        createdAt: nowIso,
        lastActiveAt: nowIso
      };
      const users = [...this.getDeviceUsers(), newUser];
      this._saveDeviceUsers(users);
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(this._activeDeviceUserIdKey, newUser.id);
          localStorage.setItem('neuroaventura_device_profile_v1', JSON.stringify({
            ...fields,
            avatar: cleanAvatar,
            updatedAt: nowIso
          }));
        }
      } catch (_) {}

      this.currentStudent = newUser;
      this.resetProgressState();
      this.sessionId = null;
      this.ensureSessionId();
      this.savePersistedState();
      return { ok: true, profile: newUser };
    }

    switchDeviceUser(userId) {
      const users = this.getDeviceUsers();
      const found = users.find((u) => u.id === userId) || this.students.find((s) => s.id === userId);
      if (!found) return null;
      const normalized = this._normalizeStudentRecord(found);
      const nowIso = new Date().toISOString();
      if (users.some((u) => u.id === normalized.id)) {
        const updated = users.map((u) => (u.id === normalized.id ? { ...u, lastActiveAt: nowIso } : u));
        this._saveDeviceUsers(updated);
      }
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(this._activeDeviceUserIdKey, normalized.id);
          localStorage.setItem('neuroaventura_device_profile_v1', JSON.stringify({
            firstName: normalized.firstName,
            lastName: normalized.lastName,
            fullName: normalized.fullName,
            name: normalized.fullName,
            avatar: normalized.avatar,
            updatedAt: nowIso
          }));
        }
      } catch (_) {}
      this.currentStudent = normalized;
      this.resetProgressState();
      this.loadPersistedState(normalized.id);
      this.currentStudent = normalized;
      this.ensureSessionId();
      this.savePersistedState();
      return normalized;
    }

    setStudent(studentId) {
      const deviceFound = this.getDeviceUsers().find((u) => u.id === studentId);
      if (deviceFound) {
        return this.switchDeviceUser(deviceFound.id);
      }
      const found = this.students.find(s => s.id === studentId);
      if (found) {
        this.currentStudent = found;
        this.resetProgressState();
        this.loadPersistedState(found.id);
        this.sessionId = null;
        this.ensureSessionId();
        this.savePersistedState();
      }
    }

    loadDeviceProfile() {
      const users = this.getDeviceUsers();
      if (users.length > 0 && typeof localStorage !== 'undefined') {
        const activeId = localStorage.getItem(this._activeDeviceUserIdKey);
        const match = users.find((u) => u.id === activeId) || users[users.length - 1];
        if (match) return match;
      }
      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem('neuroaventura_device_profile_v1');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              const fields = extractIdentityFields(parsed);
              return {
                ...fields,
                firstName: fields.firstName || 'Explorador',
                fullName: fields.fullName || 'Explorador',
                name: fields.fullName || 'Explorador',
                avatar: parsed.avatar || '🐋'
              };
            }
          }
        }
      } catch (_) {}
      return null;
    }

    setDeviceProfile({ firstName, lastName, name, avatar } = {}) {
      const fields = extractIdentityFields({ firstName, lastName, name });
      if (!fields.firstName) {
        fields.firstName = 'Explorador';
        fields.fullName = [fields.firstName, fields.lastName].filter(Boolean).join(' ');
        fields.name = fields.fullName;
      }
      const cleanAvatar = (typeof avatar === 'string' && avatar.trim()) ? avatar.trim() : '🐋';
      const existing = this.currentStudent && this.getDeviceUsers().find((u) => u.id === this.currentStudent.id);
      if (existing) {
        if (this.isDuplicateDeviceUserName(fields.fullName, existing.id)) {
          return null;
        }
        const nowIso = new Date().toISOString();
        const updatedProfile = { ...existing, ...fields, avatar: cleanAvatar, lastActiveAt: nowIso };
        const users = this.getDeviceUsers().map((u) => (u.id === existing.id ? updatedProfile : u));
        this._saveDeviceUsers(users);
        this.currentStudent = updatedProfile;
        this.savePersistedState();
        return updatedProfile;
      }
      const res = this.registerDeviceUser({ ...fields, avatar: cleanAvatar });
      return res.ok ? res.profile : null;
    }

    canAccessGame(gameNumber) {
      if (this.circuit.completed) return true;
      return this.circuit.unlocked.includes(Number(gameNumber));
    }

    recordGame1Completion(results) {
      this.metrics.game1_cpt = {
        completed: true,
        hits: results.hits || 0,
        commissions: results.commissions || 0,
        omissions: results.omissions || 0,
        reactionTimes: results.reactionTimes || [],
        meanTR: results.meanTR || 0,
        score: results.score || 0,
        starsWon: results.starsWon || 3,
        photos: results.photos || [],
        lastLevel: this.metrics.game1_cpt?.lastLevel || 1,
        levels: this.metrics.game1_cpt?.levels || {}
      };

      this.totalStars += results.starsWon || 3;

      if (!this.circuit.unlocked.includes(2)) {
        this.circuit.unlocked.push(2);
      }

      this.savePersistedState();
    }

    recordLevelProgress(gameNumber, levelNumber, score) {
      if (!this.metrics.game1_cpt.levels) {
        this.metrics.game1_cpt.levels = {};
      }
      this.metrics.game1_cpt.levels[levelNumber] = {
        completed: true,
        score: score,
        timestamp: new Date().toISOString()
      };
      if (levelNumber === 5) {
        this.metrics.game1_cpt.whaleAllLevelsCompleted = true;
      }
      this.metrics.game1_cpt.lastLevel = Math.min(5, Math.max(Number(this.metrics.game1_cpt.lastLevel || 1), Number(levelNumber) < 5 ? Number(levelNumber) + 1 : 5));
      this.savePersistedState();
    }

    hasCompletedWhaleLevel5() {
      return Boolean(
        this.metrics &&
        this.metrics.game1_cpt &&
        (this.metrics.game1_cpt.whaleAllLevelsCompleted ||
          (this.metrics.game1_cpt.levels && this.metrics.game1_cpt.levels[5]))
      );
    }

    recordGame2Completion(results = {}) {
      if (!this.metrics.game2_animals) {
        this.metrics.game2_animals = {
          completed: false,
          roundsWon: 0,
          totalScore: 0,
          starsWon: 0,
          maxSpan: 0,
          lastLevel: 1,
          levels: {}
        };
      }
      this.metrics.game2_animals.completed = true;
      this.metrics.game2_animals.totalScore = (this.metrics.game2_animals.totalScore || 0) + (results.score || 0);
      this.metrics.game2_animals.starsWon = results.starsWon || 3;
      this.metrics.game2_animals.maxSpan = Math.max(this.metrics.game2_animals.maxSpan || 0, results.maxSpan || 2);
      this.metrics.game2_animals.animalsAllLevelsCompleted = true;
      this.metrics.game2_animals.levels = Object.assign({}, this.metrics.game2_animals.levels, results.levels || {});

      this.totalStars += results.starsWon || 3;

      if (!this.circuit.unlocked.includes(3)) {
        this.circuit.unlocked.push(3);
      }

      this.savePersistedState();
    }

    recordAnimalLevelProgress(levelNumber, score) {
      if (!this.metrics.game2_animals) {
        this.metrics.game2_animals = { levels: {} };
      }
      if (!this.metrics.game2_animals.levels) {
        this.metrics.game2_animals.levels = {};
      }
      this.metrics.game2_animals.levels[levelNumber] = {
        completed: true,
        score: score,
        timestamp: new Date().toISOString()
      };
      if (levelNumber === 3) {
        this.metrics.game2_animals.animalsAllLevelsCompleted = true;
        if (!this.circuit.unlocked.includes(3)) {
          this.circuit.unlocked.push(3);
        }
      }
      this.metrics.game2_animals.lastLevel = Math.min(3, Math.max(Number(this.metrics.game2_animals.lastLevel || 1), Number(levelNumber) < 3 ? Number(levelNumber) + 1 : 3));
      this.savePersistedState();
    }

    hasCompletedAnimalLevel3() {
      return Boolean(
        this.metrics &&
        this.metrics.game2_animals &&
        (this.metrics.game2_animals.animalsAllLevelsCompleted ||
          (this.metrics.game2_animals.levels && this.metrics.game2_animals.levels[3]))
      );
    }

    recordGame3Completion(results = {}) {
      if (!this.metrics.game3_rescue) {
        this.metrics.game3_rescue = {
          completed: false,
          totalScore: 0,
          starsWon: 0,
          successfulStops: 0,
          commissions: 0,
          anticipations: 0,
          meanSSD: 0,
          lastLevel: 1,
          levels: {}
        };
      }
      this.metrics.game3_rescue.completed = true;
      this.metrics.game3_rescue.totalScore = (this.metrics.game3_rescue.totalScore || 0) + (results.score || 0);
      this.metrics.game3_rescue.starsWon = results.starsWon || 3;
      this.metrics.game3_rescue.successfulStops = (this.metrics.game3_rescue.successfulStops || 0) + (results.successfulStops || 0);
      this.metrics.game3_rescue.commissions = (this.metrics.game3_rescue.commissions || 0) + (results.commissions || 0);
      this.metrics.game3_rescue.anticipations = (this.metrics.game3_rescue.anticipations || 0) + (results.anticipations || 0);
      this.metrics.game3_rescue.meanSSD = results.meanSSD || this.metrics.game3_rescue.meanSSD || 0;
      this.metrics.game3_rescue.rescueAllLevelsCompleted = true;
      this.metrics.game3_rescue.levels = Object.assign({}, this.metrics.game3_rescue.levels, results.levels || {});

      this.totalStars += results.starsWon || 3;

      if (!this.circuit.unlocked.includes(4)) {
        this.circuit.unlocked.push(4);
      }

      this.savePersistedState();
    }

    recordRescueLevelProgress(levelNumber, score, details = {}) {
      if (!this.metrics.game3_rescue) {
        this.metrics.game3_rescue = { levels: {} };
      }
      if (!this.metrics.game3_rescue.levels) {
        this.metrics.game3_rescue.levels = {};
      }
      this.metrics.game3_rescue.levels[levelNumber] = {
        completed: true,
        score: score,
        timestamp: new Date().toISOString(),
        ...details
      };
      if (levelNumber === 3) {
        this.metrics.game3_rescue.rescueAllLevelsCompleted = true;
        if (!this.circuit.unlocked.includes(4)) {
          this.circuit.unlocked.push(4);
        }
      }
      this.metrics.game3_rescue.lastLevel = Math.min(3, Math.max(Number(this.metrics.game3_rescue.lastLevel || 1), Number(levelNumber) < 3 ? Number(levelNumber) + 1 : 3));
      this.savePersistedState();
    }

    hasCompletedRescueLevel3() {
      return Boolean(
        this.metrics &&
        this.metrics.game3_rescue &&
        (this.metrics.game3_rescue.rescueAllLevelsCompleted ||
          (this.metrics.game3_rescue.levels && this.metrics.game3_rescue.levels[3]))
      );
    }

    resetGame3Progress() {
      const prevGame3 = (this.metrics && this.metrics.game3_rescue) ? this.metrics.game3_rescue : null;
      const prevStars = prevGame3 && Number.isFinite(Number(prevGame3.starsWon))
        ? Math.max(0, Number(prevGame3.starsWon))
        : 0;

      this.totalStars = Math.max(0, (Number(this.totalStars) || 0) - prevStars);

      if (!this.metrics) {
        this.metrics = {};
      }

      this.metrics.game3_rescue = {
        completed: false,
        rescueAllLevelsCompleted: false,
        currentLevel: 1,
        lastLevel: 1,
        totalScore: 0,
        starsWon: 0,
        successfulStops: 0,
        commissions: 0,
        anticipations: 0,
        meanSSD: 0,
        levels: {}
      };

      const game4 = this.metrics.game4_aquarium;
      const hasGame4Progress = Boolean(
        game4 &&
        (game4.completed ||
          game4.aquariumAllPhasesCompleted ||
          (Number(game4.totalScore) > 0) ||
          (game4.phases && Object.keys(game4.phases).length > 0))
      );

      if (this.circuit && Array.isArray(this.circuit.unlocked) && !hasGame4Progress) {
        this.circuit.unlocked = this.circuit.unlocked.filter((stationId) => stationId !== 4);
        this.circuit.completed = false;
      }

      this.savePersistedState();
      return { ...this.metrics.game3_rescue };
    }

    resetCircuit() {
      this.circuit = {
        order: [1, 2, 3, 4],
        unlocked: [1],
        completed: false
      };
      if (this.metrics.game1_cpt) this.metrics.game1_cpt.completed = false;
      if (this.metrics.game2_animals) this.metrics.game2_animals.completed = false;
      if (this.metrics.game3_rescue) this.metrics.game3_rescue.completed = false;
      if (this.metrics.game4_aquarium) this.metrics.game4_aquarium.completed = false;
      this.savePersistedState();
    }

    recordAquariumPhaseProgress(phaseNumber, score, details = {}) {
      if (!this.metrics.game4_aquarium) {
        this.metrics.game4_aquarium = { phases: {} };
      }
      if (!this.metrics.game4_aquarium.phases) {
        this.metrics.game4_aquarium.phases = {};
      }
      this.metrics.game4_aquarium.phases[phaseNumber] = {
        completed: true,
        score: score,
        timestamp: new Date().toISOString(),
        ...details
      };
      this.metrics.game4_aquarium.lastLevel = Math.min(3, Math.max(Number(this.metrics.game4_aquarium.lastLevel || 1), Number(phaseNumber) < 3 ? Number(phaseNumber) + 1 : 3));
      if (phaseNumber === 4) {
        this.metrics.game4_aquarium.aquariumAllPhasesCompleted = true;
        this.circuit.completed = true;
      }
      this.savePersistedState();
    }

    recordGame4Completion(results = {}) {
      if (!this.metrics.game4_aquarium) {
        this.metrics.game4_aquarium = {
          completed: false,
          totalScore: 0,
          starsWon: 0,
          welfare: 100,
          updatingErrors: 0,
          repetitions: 0,
          lastLevel: 1,
          phases: {}
        };
      }
      this.metrics.game4_aquarium.completed = true;
      this.metrics.game4_aquarium.totalScore = (this.metrics.game4_aquarium.totalScore || 0) + (results.score || 0);
      this.metrics.game4_aquarium.starsWon = results.starsWon || 3;
      this.metrics.game4_aquarium.welfare = results.welfare !== undefined ? results.welfare : (this.metrics.game4_aquarium.welfare || 100);
      this.metrics.game4_aquarium.updatingErrors = (this.metrics.game4_aquarium.updatingErrors || 0) + (results.updatingErrors || 0);
      this.metrics.game4_aquarium.repetitions = (this.metrics.game4_aquarium.repetitions || 0) + (results.repetitions || 0);
      this.metrics.game4_aquarium.aquariumAllPhasesCompleted = true;
      this.metrics.game4_aquarium.phases = Object.assign({}, this.metrics.game4_aquarium.phases, results.phases || {});

      this.totalStars += results.starsWon || 3;
      this.circuit.completed = true;
      this.savePersistedState();
    }

    hasCompletedAquariumPhase4() {
      return Boolean(
        this.metrics &&
        this.metrics.game4_aquarium &&
        (this.metrics.game4_aquarium.aquariumAllPhasesCompleted ||
          (this.metrics.game4_aquarium.phases && this.metrics.game4_aquarium.phases[4]))
      );
    }

    unlockAllStations() {
      this.circuit.unlocked = [1, 2, 3, 4];
      this.circuit.completed = true;
      this.savePersistedState();
    }
  }

  return SessionState;
});
