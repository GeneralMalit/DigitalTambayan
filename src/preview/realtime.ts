import { USER_IDS } from './seed';
import { db, subscribePg, type PgPayload } from './store';

export type BroadcastMessage = { type: 'broadcast'; event: string; payload: unknown };
type Message = PgPayload | BroadcastMessage;
type Handler = (message: Message) => void;
type BindingFilter = { event?: string; schema?: string; table?: string; filter?: string };
type ChannelOptions = { config?: { broadcast?: { self?: boolean } } };
type Binding = {
  type: 'postgres_changes' | 'broadcast';
  event: string;
  table?: string;
  filter?: string;
  callback: Handler;
};

const DELIVERY_MS = 20;
const TYPING_PREFIX = 'typing:';
const PEER_START_MS = 4000;
const PEER_STOP_AFTER_MS = 3500;
const PEER_CYCLE_MS = 14000;

const topics = new Map<string, Set<MockChannel>>();
const peerTimers = new Map<string, ReturnType<typeof setInterval>>();

function membersOf(topic: string): Set<MockChannel> {
  let members = topics.get(topic);
  if (!members) {
    members = new Set();
    topics.set(topic, members);
  }
  return members;
}

function fanOut(topic: string, event: string, payload: unknown, from?: MockChannel): void {
  for (const channel of topics.get(topic) ?? []) {
    if (channel === from && !from.options.config?.broadcast?.self) continue;
    channel.scheduleBroadcast(event, payload);
  }
}

function startPeerTyping(roomId: string): void {
  if (peerTimers.has(roomId)) return;
  if (!db.room_members.some(member => member.room_id === roomId && member.user_id === USER_IDS.mika)) return;
  const topic = `${TYPING_PREFIX}${roomId}`;
  const payload = { userId: USER_IDS.mika, username: 'mika' };
  const cycle = (): void => {
    setTimeout(() => fanOut(topic, 'typing_start', payload), PEER_START_MS);
    setTimeout(() => fanOut(topic, 'typing_stop', payload), PEER_START_MS + PEER_STOP_AFTER_MS);
  };
  cycle();
  peerTimers.set(roomId, setInterval(cycle, PEER_CYCLE_MS));
}

function stopPeerTyping(topic: string): void {
  if (!topic.startsWith(TYPING_PREFIX)) return;
  const roomId = topic.slice(TYPING_PREFIX.length);
  const timer = peerTimers.get(roomId);
  if (timer === undefined) return;
  clearInterval(timer);
  peerTimers.delete(roomId);
}

export class MockChannel {
  private readonly bindings: Binding[] = [];
  private unbind: Array<() => void> = [];
  private joined = false;

  constructor(
    readonly topic: string,
    readonly options: ChannelOptions,
  ) {}

  on(type: 'postgres_changes' | 'broadcast', filter: BindingFilter, callback: Handler): this {
    this.bindings.push({
      type,
      event: filter.event ?? '*',
      table: filter.table,
      filter: filter.filter,
      callback,
    });
    return this;
  }

  subscribe(status?: (state: 'SUBSCRIBED') => void): this {
    if (this.joined) return this;
    this.joined = true;
    for (const binding of this.bindings) {
      if (binding.type === 'postgres_changes' && binding.table) {
        this.unbind.push(
          subscribePg({
            table: binding.table,
            event: binding.event,
            filter: binding.filter,
            cb: binding.callback,
          }),
        );
      }
    }
    membersOf(this.topic).add(this);
    if (this.topic.startsWith(TYPING_PREFIX)) startPeerTyping(this.topic.slice(TYPING_PREFIX.length));
    if (status) setTimeout(() => status('SUBSCRIBED'), 0);
    return this;
  }

  send(message: { type: 'broadcast'; event: string; payload?: unknown }): Promise<'ok'> {
    fanOut(this.topic, message.event, message.payload, this);
    return Promise.resolve('ok');
  }

  unsubscribe(): Promise<'ok'> {
    for (const release of this.unbind) release();
    this.unbind = [];
    this.joined = false;
    const members = topics.get(this.topic);
    if (members) {
      members.delete(this);
      if (members.size === 0) {
        topics.delete(this.topic);
        stopPeerTyping(this.topic);
      }
    }
    return Promise.resolve('ok');
  }

  scheduleBroadcast(event: string, payload: unknown): void {
    setTimeout(() => this.deliver(event, payload), DELIVERY_MS);
  }

  private deliver(event: string, payload: unknown): void {
    if (!this.joined) return;
    for (const binding of this.bindings) {
      if (binding.type === 'broadcast' && binding.event === event) {
        binding.callback({ type: 'broadcast', event, payload });
      }
    }
  }
}

export function channel(name: string, options: ChannelOptions = {}): MockChannel {
  return new MockChannel(name, options);
}

export function removeChannel(target: MockChannel): Promise<'ok'> {
  return target.unsubscribe();
}
