// Every kind of building, registered by its family file (see registry.js).
import './homes.js';
import './civic.js';
import './shops.js';
import './parks.js';
import './sports.js';
import './transport.js';
import './industry.js';
import './towers.js';
import './fields.js';

export { KINDS, defineKind, kindName, statsOf, kindsWith } from './registry.js';
