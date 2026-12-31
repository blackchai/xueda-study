<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { ApiError, request } from '@/services/httpClient'

interface Entry {
  id: string
  mine: boolean
  kind: 'meet' | 'plan' | 'chat' | 'remind'
  body: string
  status: 'accepted' | 'pending' | 'cancelled' | 'rejected'
  at: string
  scheduled: string
  myDone: boolean
  peerDone: boolean
}
interface Room {
  peer: string
  today: string
  sharing: boolean
  minutes: number
  peerMinutes: number | null
  messages: Entry[]
  more: boolean
  plans: Entry[]
}
const props = defineProps<{ relationId: string }>()
const path = '/buddies/' + props.relationId + '/space'
const room = ref<Room>()
const error = ref(''), busy = ref(false), text = ref(''), topic = ref(''), scheduled = ref('')
const type = ref<'plan' | 'meet'>('meet')
const stream = ref<HTMLElement>()
const labels = { accepted: '已确认', pending: '待确认', cancelled: '已取消', rejected: '已婉拒' }
const time = (s: string) => new Date(s).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', dateStyle: 'short', timeStyle: 'short', hour12: false })
let limit = 50, loading = false, disposed = false, version = 0
async function load(force = false): Promise<void> {
  if (disposed || (!force && (loading || busy.value || document.hidden))) return
  const ticket = ++version
  loading = true
  try {
    const result = (await request<Room>(path + '?limit=' + limit)).data
    if (ticket !== version || disposed) return
    const box = stream.value
    const bottom = !box || box.scrollHeight - box.clientHeight - box.scrollTop < 45
    const oldHeight = box?.scrollHeight ?? 0
    const earlier = room.value?.messages.at(0)?.id !== result.messages.at(0)?.id
    room.value = result
    error.value = ''
    await nextTick()
    if (stream.value) {
      if (earlier && oldHeight && result.messages.length > 50) stream.value.scrollTop += stream.value.scrollHeight - oldHeight
      else if (bottom || force) stream.value.scrollTop = stream.value.scrollHeight
    }
  } catch (e) {
    if (ticket !== version) return
    room.value = undefined
    error.value = e instanceof Error ? e.message : '同步失败'
    if (e instanceof ApiError && [401, 404].includes(e.status)) window.clearInterval(timer)
  } finally { if (ticket === version) loading = false }
}
async function send(action: string, extra: object = {}): Promise<void> {
  if (busy.value) return
  busy.value = true
  try {
    await request(path, { method: 'POST', body: JSON.stringify({ action, ...extra }) })
    if (action === 'chat') text.value = ''
    if (action === 'meet' || action === 'plan') { topic.value = ''; scheduled.value = '' }
    if (action === 'remind') ElMessage.success('已发送站内打卡提醒')
  } catch (e) { ElMessage.error(e instanceof Error ? e.message : '操作失败') }
  finally { await load(true); busy.value = false }
}
const timer = window.setInterval(() => void load(), 5000)
const sync = () => void load()
document.addEventListener('visibilitychange', sync)
onBeforeUnmount(() => {
  disposed = true
  window.clearInterval(timer)
  document.removeEventListener('visibilitychange', sync)
})
void load(true)
</script>

<template>
  <div class="space">
    <el-alert v-if="error" type="error" :closable="false" :title="error"><el-button link @click="load(true)">重新加载</el-button></el-alert>
    <el-skeleton v-else-if="!room" :rows="6" animated />
    <template v-else>
      <section class="summary">
        <div class="row"><h2>与 {{ room.peer }} 共学</h2><small>{{ room.today }} · 北京时间</small></div>
        <div class="row stats">
          <strong>我 · {{ room.minutes ? room.minutes + ' 分钟' : '未打卡' }}</strong>
          <strong>对方 · {{ room.peerMinutes === null ? '未分享' : room.peerMinutes ? room.peerMinutes + ' 分钟' : '未打卡' }}</strong>
        </div>
        <div class="row">
          <el-switch :model-value="room.sharing" :disabled="busy" active-text="分享我的今日时长" @change="send('share', { enabled: $event })" />
          <el-button round :disabled="busy" @click="send('remind')">提醒打卡</el-button>
        </div>
        <small>开启后每天仅向此搭子显示当天打卡总时长，可随时关闭。每天可提醒一次。</small>
      </section>
      <h3>私信</h3>
      <div ref="stream" class="stream" role="log">
        <el-button v-if="room.more && limit < 500" link @click="limit += 50; load(true)">更早的消息</el-button>
        <p v-if="!room.messages.length">暂时没有消息，和搭子打个招呼吧。</p>
        <article v-for="msg in room.messages" :key="msg.id" :class="{ mine: msg.mine }">
          <small>{{ msg.mine ? '我' : room.peer }} · {{ time(msg.at) }}</small>
          <div>{{ msg.body }}</div>
        </article>
      </div>
      <form class="row" @submit.prevent="text.trim() && send('chat', { body: text })">
        <el-input v-model="text" :disabled="busy" maxlength="1000" placeholder="给搭子发消息" />
        <el-button native-type="submit" type="primary" :disabled="busy || !text.trim()">发送</el-button>
      </form>
      <h3>约学与共同计划</h3>
      <el-radio-group v-model="type" :disabled="busy">
        <el-radio-button value="meet">约一起学习</el-radio-button>
        <el-radio-button value="plan">共同计划</el-radio-button>
      </el-radio-group>
      <el-input v-model="topic" :disabled="busy" maxlength="200" :placeholder="type === 'meet' ? '学习内容、地点或线上方式' : '写下共同任务和完成标准'" />
      <label v-switch-panel="type">{{ type === 'meet' ? '开始' : '截止' }}时间（北京时间）
        <input v-model="scheduled" :disabled="busy" type="datetime-local" />
      </label>
      <el-button type="primary" plain :disabled="busy || !scheduled || !topic.trim()" @click="send(type, { body: topic, scheduled: scheduled + '+08:00' })">发给搭子确认</el-button>
      <p v-if="!room.plans.length">确认后，双方可以分别标记完成并查看彼此进度。</p>
      <section v-for="p in room.plans" :key="p.id" class="plan">
        <div class="row"><strong>{{ p.kind === 'meet' ? '约学' : '计划' }} · {{ p.body }}</strong><el-tag>{{ labels[p.status] }}</el-tag></div>
        <p>{{ p.mine ? '我' : room.peer }} 发起 · {{ time(p.scheduled) }} {{ p.kind === 'meet' ? '开始' : '截止' }}</p>
        <div v-if="p.status === 'pending' && !p.mine">
          <el-button type="primary" :disabled="busy" @click="send('accept', { target: p.id })">接受</el-button>
          <el-button :disabled="busy" @click="send('reject', { target: p.id })">婉拒</el-button>
        </div>
        <template v-if="p.status === 'accepted'">
          <p>我 · {{ p.myDone ? '已完成' : '未完成' }} · 对方 · {{ p.peerDone ? '已完成' : '未完成' }}</p>
          <el-button type="primary" :disabled="busy" @click="send('toggle', { target: p.id })">{{ p.myDone ? '撤销完成' : '标记完成' }}</el-button>
        </template>
        <el-popconfirm v-if="p.status === 'accepted' || (p.mine && p.status === 'pending')" title="确定取消双方的安排？" @confirm="send('cancel', { target: p.id })">
          <template #reference><el-button text :disabled="busy">取消安排</el-button></template>
        </el-popconfirm>
      </section>
    </template>
  </div>
</template>

<style scoped>
.space { display: flex; flex-direction: column; gap: 12px; overflow-wrap: anywhere; color: var(--text-strong); }
.summary, .plan, .stream { padding: 16px; background: #f6f7ff; border-radius: 16px; }
.plan { background: white; border: 1px solid #e5e7f3; }
.row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; }
h2, h3 { margin: 0; font-size: 17px; }
h3 { margin-top: 10px; }
p, small, label { font-size: 13px; line-height: 1.65; color: var(--text-secondary); }
.stats { margin: 16px 0; color: var(--primary); }
.stream { max-height: 300px; overflow-y: auto; }
article { display: flex; flex-direction: column; align-items: flex-start; margin: 6px 0; }
.mine { align-items: flex-end; }
article div { background: white; max-width: 88%; border-radius: 12px; padding: 9px 13px; white-space: pre-wrap; }
.mine div { background: var(--primary); color: white; }
form .el-input { flex: 1; min-width: 120px; }
input { width: 100%; box-sizing: border-box; border: 1px solid #dcdfe6; border-radius: 8px; padding: 9px; color: inherit; }
</style>
