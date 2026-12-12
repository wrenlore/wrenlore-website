import { useState } from 'react';
import { ArrowRight, ArrowLeft, RotateCcw, BookOpen, History, FileText, ArrowLeftRight, Users, MessagesSquare, Link2, Check } from 'lucide-react';
import { examples, examplePath } from '../data/examples';
import '../styles/examples.css';

type Snapshot = { author: string; note: string; fields: [string, string][] };
type Scene = {
  actor: string;
  heading: string;
  text: string;
  choices?: [string, string];
  action?: string;
  update?: Snapshot;
};

function handover(second: boolean): Scene[] {
  const count = second ? 103 : 97;
  return [
    { actor: 'You in Codex', heading: 'Leave a decision for the next session',
      text: '“We’ve tried Field Guide twice. Atlas asked us to come back at 100 stars. Save that for the next session.”',
      action: 'Save with Codex',
      update: {author: 'You', note: 'Created the plan', fields: [['Goal', 'Find readers for our open-source project.'],['Directories to try','Field Guide and Atlas']] } },
    { actor: 'Fresh OpenCode session', heading: 'What should we try next?',
      text: 'Choose a star count, then ask OpenCode to check the plan. This session has no access to the Codex chat.',
      choices: ['97 stars', '103 stars'], action: 'Ask OpenCode',
      update: {author: 'You via Codex', note: 'Added outcomes and a condition', fields: [['Field Guide', 'Two submissions, no reply. Wait for the editor.'],['Atlas','Revisit once the project has 100 GitHub stars.']] } },
    { actor: 'OpenCode · Plan read', heading: second ? 'Atlas is worth another look' : 'Atlas can wait',
      text: second ? 'At 103 stars, we meet the recorded threshold. Check the current Atlas rules before applying. Leave Field Guide with the editor.' : 'At 97 stars, we’re three short of the Atlas threshold. Field Guide already has two submissions. I’d work on the demo this week.',
      choices: ['97 stars', '103 stars'], action: 'Record recommendation' },
    { actor: 'You via OpenCode', heading: 'Ready for another session',
      text: 'Codex can now read the updated recommendation and the reason behind it. No directory was contacted.',
      update: {author: 'You via OpenCode', note: 'Recorded the recommendation', fields: [['Field Guide','Wait for the editor after two submissions.'],['Atlas', count + ' stars against a threshold of 100.'],['Next action',second ? 'Recheck the Atlas rules before applying.' : 'Improve the demo. Check again at 100 stars.']] } },
  ];
}

function outreach(second: boolean): Scene[] {
  const taken = second ? 'River' : 'Juniper';
  const open = second ? 'Juniper' : 'River';
  return [
    {actor: 'Maya · Community chat', heading: 'Who will contact the maintainer?',
      text: 'Maya volunteers to handle one invitation. Pick a project for her agent to record on the shared wiki.',
      choices: ['Juniper', 'River'], action: 'Record Maya’s choice',
      update: {author: 'Tom', note: 'Listed two invitations', fields: [['Juniper','No owner yet'],['River','No owner yet']]}},
    {actor: 'Tom · A separate agent', heading: 'Tom missed the conversation',
      text: '“I can take an invitation. Read our page and check which project still needs someone.” His agent can see the shared page and has no access to Maya’s chat.',
      action: 'Check the shared page',
      update: {author: 'Maya via Franny',note: 'Claimed '+taken,fields: [[taken,'Maya will send the invitation.'],[open,'No owner yet']]}},
    {actor: 'Tom via Codex', heading: 'Take '+open,
      text: 'Maya is handling '+taken+'. The outreach page shows no owner for '+open+'. Should I assign it to you?',
      action: 'Assign '+open+' to Tom'},
    {actor: 'Maya · Browser', heading: 'Two owners, no duplicate outreach',
      text: 'Maya can see Tom’s update on the same page. Both people kept their own tools and private conversations. The invitations are still theirs to send.',
      update: {author:'Tom via Codex',note:'Claimed '+open,fields:[[taken,'Maya · Invitation planned'],[open,'Tom · Invitation planned']]}}
  ];
}

function publication(second: boolean, alternate: boolean): Scene[] {
  const question = second ? 'Will you share the slides?' : 'Will the workshop be recorded?';
  const initial = second ? 'All slides will be public.' : 'The entire workshop will be recorded.';
  const correction = second
    ? (alternate ? 'Attendees get the slides by email.' : 'Only the keynote slides will be public.')
    : (alternate ? 'Only the closing panel will be recorded.' : 'Only the talks will be recorded.');
  const script = second
    ? (alternate ? 'Watch your inbox after the workshop. We’ll email the slides to attendees.' : 'Look for the keynote slides on our site. The rest of the decks stay private.')
    : (alternate ? 'Join us live for the talks. You can catch the closing panel on replay.' : 'Catch the talks on replay. Join us live for the hands-on sessions.');
  return [
    {actor:'Visitor · Website form',heading:'Ask the workshop organisers',
      text:'“'+question+'”',
      choices:['Recordings','Slides'],action:'Submit question',
      update:{author:'Organisers',note:'Opened the question queue',fields:[['Inbox','Waiting for the first question.']]}},
    {actor:'Form integration · MCP',heading:'A question arrives in WrenLore',
      text:'A server-side integration creates a page. A research agent can now check last year’s event notes and propose an answer.',
      action:'Draft from event notes',update:{author:'Organiser via form',note:'Submitted a question',fields:[['Visitor question',question],['Status','Awaiting research']]}},
    {actor:'You · Human review',heading:'Last year’s policy has changed',
      text:'The draft uses last year’s notes. Select this year’s policy to correct the page while an agent still has the old draft open.',
      choices:second ? ['Keynote public','Email attendees'] : ['Talks only','Panel only'],action:'Save correction',
      update:{author:'Jo via research agent',note:'Drafted from last year’s notes',fields:[['Question',question],['Unreviewed draft',initial]]}},
    {actor:'Script agent · Revision conflict',heading:'Your correction survives',
      text:'The agent tried to save a script based on revision 3. WrenLore rejected the stale edit. Let the agent reread your correction and write a new script.',
      action:'Reread and write script',update:{author:'You',note:'Corrected the policy',fields:[['Question',question],['Reviewed answer',correction]]}},
    {actor:'You · Final review',heading:'Ready for your approval?',
      text:'Check the answer and script together. Go back to change the policy, or approve both for the simulated publishing tool.',
      action:'Approve and publish',update:{author:'Jo via script agent',note:'Added the revised script',fields:[['Question',question],['Answer',correction],['Video script',script]]}},
    {actor:'Publishing tool · Simulation',heading:'One correction, two outputs',
      text:'The public Q&A and video copy now agree. No content has left this simulation.',
      update:{author:'You',note:'Approved the final copy',fields:[[question,correction],['Approved script',script]]}},
  ];
}

const icons = [ArrowLeftRight, Users, MessagesSquare];
const pages = ['Distribution plan', 'Community outreach', 'Workshop Q&A'];

export default function Walkthrough({ start = 0, standalone = false }) {
  const [index, setIndex] = useState(start);
  const [step, setStep] = useState(0);
  const [second, setSecond] = useState(false);
  const [alternate, setAlternate] = useState(false);
  const [revision, view] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState('');
  const scenarios = [handover, outreach, publication];
  const scenes = scenarios[index](second, alternate);
  const scene = scenes[step];
  const updates = scenes.slice(0,step+1).flatMap(s => s.update ? [s.update] : []);
  const current = revision ?? updates.length - 1;
  const snapshot = updates[current];
  const Heading = standalone ? 'h2' : 'h3';
  const policy = index === 2 && step === 2;

  function move(next: number) {
    setStep(next);
    view(null);
    if (!next) { setSecond(false); setAlternate(false); }
  }
  async function share() {
    const url = new URL(examplePath(index), location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch { setManual(url); }
  }

  return <div className="story">
    <nav aria-label="Interactive examples" className="story-nav">
      {examples.map((ex,i) => {
        const Icon = icons[i];
        return <a key={ex.slug} href={examplePath(i)} aria-current={index===i ? (standalone ? 'page' : 'true') : undefined}
          onClick={event => {
            if (standalone || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            if (i !== index) { setIndex(i); move(0); setManual(''); setCopied(false); }
          }}><Icon size={19} aria-hidden />{ex.label}</a>
      })}
    </nav>
    <div className="story-frame">
      <div className="story-controls">
        <div className="story-meta"><span>Simulation · Step {step+1} of {scenes.length}</span>
          <button type="button" onClick={()=>move(0)}><RotateCcw size={14} aria-hidden/>Restart</button></div>
        <div className="story-marks" aria-hidden>{scenes.map((_,i)=><i key={i} data-filled={i<=step}/>)}</div>
        <div className="story-note" aria-live="polite" aria-atomic="true">
          <div className="story-author">{scene.actor}</div>
          <Heading>{scene.heading}</Heading>
          <p>{scene.text}</p>
        </div>
        {scene.choices && <div className="story-pick" role="group" aria-label={policy ? 'Correct the policy' : index===2 ? 'Choose a question' : index===1 ? 'Choose a project' : 'Change the star count'}>
          {scene.choices.map((choice,i)=><button type="button" key={choice} aria-pressed={(policy ? alternate : second)===Boolean(i)}
            onClick={()=>{ (policy ? setAlternate : setSecond)(Boolean(i)); view(null); }}>{choice}</button>)}
        </div>}
        <div className="story-run">
          <button type="button" aria-label="Previous step" disabled={!step} onClick={()=>move(step-1)}><ArrowLeft size={17} aria-hidden/></button>
          <button type="button" className="story-next" onClick={()=>move(scene.action ? step+1 : 0)}>{scene.action ?? 'Try another choice'}<ArrowRight size={17} aria-hidden/></button>
        </div>
      </div>
      <section className="story-doc" aria-label="Example wiki page">
        <div className="story-meta"><b><BookOpen size={16} aria-hidden/>WrenLore</b>
          <button type="button" aria-expanded={revision!==null} onClick={()=>view(revision===null ? updates.length-1 : null)}>
            <History size={16} aria-hidden/>{revision===null ? 'Page history' : 'Back to latest'}
          </button>
        </div>
        {revision!==null && <div className="story-history">
          {updates.map((u,i)=><button type="button" key={i} aria-pressed={i===current} onClick={()=>view(i)}>
            <b>v{i+1}</b> {u.note}</button>)}
        </div>}
        <div className="story-page" aria-live="polite">
          <Heading>{pages[index]}</Heading>
          <span>Revision {current+1} of {updates.length} · {snapshot.author}</span>
          <dl>{snapshot.fields.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </div>
      </section>
    </div>
    <div className="story-tools">
      <a href={standalone ? '/#examples' : examplePath(index)}><FileText size={16} aria-hidden/>{standalone ? 'All examples' : 'Open the full example'}</a>
      <button type="button" onClick={share} aria-live="polite">{copied ? <Check size={16} aria-hidden/> : <Link2 size={16} aria-hidden/>}{copied ? 'Link copied' : 'Copy link'}</button>
    </div>
    {manual && <input readOnly aria-label="Example URL" onFocus={e=>e.target.select()} value={manual}/>}
  </div>
}
