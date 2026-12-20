import { validateLesson, type Lesson, type KnowledgeCheck } from './lessonSchema';

interface LessonBlueprint {
  id: string;
  category: string;
  minutes: number;
  visualType: 'illustration' | 'skeleton' | '3d-model' | 'timeline' | 'interactive-card';
  visualAssetId?: string;
  titleEn: string;
  titleTa: string;
  descEn: string;
  descTa: string;
  seeEn: string;
  seeTa: string;
  understandEn: string;
  understandTa: string;
  exploreEn: string;
  exploreTa: string;
  rememberEn: string;
  rememberTa: string;
  refTitle: string;
  refSource: string;
  refUrl?: string;
  q1: KnowledgeCheck;
  q2: KnowledgeCheck;
}

const BLUEPRINTS: LessonBlueprint[] = [
  {
    id: 'L001',
    category: 'Onboarding',
    minutes: 3,
    visualType: 'illustration',
    visualAssetId: 'sprint',
    titleEn: 'Welcome to Thiran',
    titleTa: 'திறனுக்கு வரவேற்கிறோம்',
    descEn: 'Understand how a single camera helps students explore sports and movement safely.',
    descTa: 'ஒரு சாதாரண கேமரா மாணவர்களுக்கு விளையாட்டையும் இயக்கத்தையும் பாதுகாப்பாக அறிய எவ்வாறு உதவுகிறது.',
    seeEn: 'Thiran works on an ordinary phone or laptop—no wearables, expensive labs, or sign-in required to try a sample.',
    seeTa: 'சாதாரண கைபேசி அல்லது மடிக்கணினியிலேயே திறன் இயங்கும்; மாதிரிப் பயிற்சிக்கு உள்நுழைவு தேவையில்லை.',
    understandEn: 'Movement analysis runs locally on your device. Thiran explains what the camera observes instead of handing out mysterious scores.',
    understandTa: 'இயக்கப் பகுப்பாய்வு உங்கள் சாதனத்திலேயே நடக்கும். புரியாத மதிப்பெண்களுக்குப் பதிலாகக் கேமரா பார்த்ததைத் திறன் விளக்குகிறது.',
    exploreEn: 'Try switching between English and Tamil anytime—your learning progress stays safe in this browser.',
    exploreTa: 'எப்போது வேண்டுமானாலும் தமிழ் மற்றும் ஆங்கிலத்திற்கு மாறலாம்—உங்கள் கற்றல் முன்னேற்றம் பாதுகாப்பாக இருக்கும்.',
    rememberEn: 'Review both key takeaways below to complete your first onboarding lesson.',
    rememberTa: 'உங்கள் முதல் பாடத்தை முடிக்கக் கீழுள்ள இரு கேள்விகளுக்குப் பதிலளிக்கவும்.',
    refTitle: 'Thiran AI Product Architecture',
    refSource: 'Thiran Team Documentation',
    q1: {
      id: 'L001-q1',
      prompt: { 'en-IN': 'What hardware do you need to explore Thiran?', 'ta-IN': 'திறனைப் பயன்படுத்த எந்தக் கருவி போதும்?' },
      options: [
        { id: 'a', label: { 'en-IN': 'A single phone or laptop camera', 'ta-IN': 'ஒரு கைபேசி அல்லது மடிக்கணினி கேமரா' } },
        { id: 'b', label: { 'en-IN': 'Full motion-capture suit', 'ta-IN': 'முழு மோஷன்-கேப்சர் உடை' } },
        { id: 'c', label: { 'en-IN': 'Six synchronized cameras', 'ta-IN': 'ஆறு இணைக்கப்பட்ட கேமராக்கள்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Thiran is built for grassroots schools and homes using a single ordinary camera.',
        'ta-IN': 'பள்ளிகளும் வீடுகளும் எளிதாகப் பயன்படுத்த ஒரு சாதாரண கேமராவே போதுமானதாக திறன் வடிவமைக்கப்பட்டுள்ளது.',
      },
    },
    q2: {
      id: 'L001-q2',
      prompt: { 'en-IN': 'Where does live camera pose processing happen?', 'ta-IN': 'நேரடி கேமரா இயக்கப் பகுப்பாய்வு எங்கே நடக்கிறது?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Uploaded continuously to a cloud server', 'ta-IN': 'கிளவுட் சர்வரில் தொடர்ந்து பதிவேற்றப்படும்' } },
        { id: 'b', label: { 'en-IN': 'Locally inside your browser', 'ta-IN': 'உங்கள் உலாவியிலேயே உள்ளூராக' } },
      ],
      correctOptionId: 'b',
      explanation: {
        'en-IN': 'Raw video stays on your device for strong student privacy.',
        'ta-IN': 'மாணவர்களின் தனியுரிமையைப் பாதுகாக்க மூலக் காணொளி சாதனத்திலேயே இருக்கும்.',
      },
    },
  },
  {
    id: 'L002',
    category: 'Foundations',
    minutes: 4,
    visualType: 'skeleton',
    visualAssetId: 'squat',
    titleEn: 'How AI sees movement',
    titleTa: 'AI இயக்கத்தை எவ்வாறு புரிந்துகொள்கிறது?',
    descEn: 'Learn how visible body landmarks represent shoulders, hips, knees, and ankles.',
    descTa: 'தோள்பட்டை, இடுப்பு, முழங்கால் மற்றும் கணுக்கால் புள்ளிகள் மூலம் இயக்கம் எவ்வாறு கவனிக்கப்படுகிறது.',
    seeEn: 'Instead of judging appearances, the pose engine tracks simple geometric points—like shoulders, elbows, hips, knees, and ankles.',
    seeTa: 'தோற்றத்தை மதிப்பிடாமல் தோள், முழங்கை, இடுப்பு, முழங்கால், கணுக்கால் போன்ற எளிய புள்ளிகளையே இயந்திரம் கவனிக்கிறது.',
    understandEn: 'Landmarks are labeled observed, estimated, or unavailable. When a joint is hidden, Thiran leaves a gap instead of pretending.',
    understandTa: 'புள்ளிகள் காணப்பட்டவை, மதிப்பிடப்பட்டவை, கிடைக்காதவை எனப் பிரிக்கப்படுகின்றன. மறைந்த மூட்டைத் திறன் யூகிக்காது.',
    exploreEn: 'Watch the sample skeleton and note which joints stay brightest during a full squat or stride.',
    exploreTa: 'மாதிரி எலும்புக்கூட்டைக் கவனித்து இயக்கத்தின்போது எந்த மூட்டுகள் தெளிவாகத் தெரிகின்றன என்பதைப் பாருங்கள்.',
    rememberEn: 'Check your understanding of pose landmarks and missing evidence.',
    rememberTa: 'இயக்கப் புள்ளிகள் மற்றும் காணாத ஆதாரத்தைப் பற்றிய கேள்விகளுக்குப் பதிலளிக்கவும்.',
    refTitle: 'MediaPipe Pose Landmarker (33 landmarks)',
    refSource: 'Google AI Edge',
    refUrl: 'https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker',
    q1: {
      id: 'L002-q1',
      prompt: { 'en-IN': 'What should Thiran do when important landmarks are not visible?', 'ta-IN': 'முக்கிய இயக்கப் புள்ளிகள் தெரியாதபோது திறன் என்ன செய்ய வேண்டும்?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Guess the missing movement', 'ta-IN': 'காணாத இயக்கத்தை யூகிப்பது' } },
        { id: 'b', label: { 'en-IN': 'Report insufficient evidence', 'ta-IN': 'போதுமான தகவல் இல்லை எனத் தெரிவிப்பது' } },
        { id: 'c', label: { 'en-IN': 'Automatically increase the result', 'ta-IN': 'மதிப்பைத் தானாக அதிகரிப்பது' } },
      ],
      correctOptionId: 'b',
      explanation: {
        'en-IN': 'Honest abstention prevents false counts when a limb leaves the frame or is blocked.',
        'ta-IN': 'உடல் பகுதி மறைந்தால் தவறான எண்ணிக்கையைத் தவிர்க்க நேர்மையான தகவல்-இன்மை அறிவிப்பே சிறந்தது.',
      },
    },
    q2: {
      id: 'L002-q2',
      prompt: { 'en-IN': 'Are single-camera 2D angles identical to medical 3D angles?', 'ta-IN': 'ஒற்றை கேமரா 2D கோணங்கள் மருத்துவ 3D கோணங்களுக்குச் சமமா?' },
      options: [
        { id: 'a', label: { 'en-IN': 'No — they are projected estimates that depend on camera view', 'ta-IN': 'இல்லை — அவை கேமரா கோணத்தைப் பொறுத்த 2D மதிப்பீடுகள்' } },
        { id: 'b', label: { 'en-IN': 'Yes — always 100% identical', 'ta-IN': 'ஆம் — எப்போதும் 100% சமம்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Single-camera measurements are supporting educational estimates, not medical diagnostics.',
        'ta-IN': 'ஒற்றை கேமரா அளவுகள் கல்வி உதவியே; மருத்துவப் பரிசோதனை அல்ல.',
      },
    },
  },
  {
    id: 'L003',
    category: 'Foundations',
    minutes: 4,
    visualType: 'timeline',
    visualAssetId: 'squat',
    titleEn: 'Understanding movement phases',
    titleTa: 'இயக்க நிலைகளைப் புரிந்துகொள்ளுதல்',
    descEn: 'Break every exercise down into start, movement excursion, and controlled return.',
    descTa: 'ஒவ்வொரு பயிற்சியையும் தொடக்கம், இயக்கப் பயணம், திரும்புதல் எனப் பிரித்து அறியுங்கள்.',
    seeEn: 'Every smooth movement tells a sequence story: start posture, main action, peak depth or height, and return.',
    seeTa: 'ஒவ்வொரு இயக்கத்திற்கும் ஒரு வரிசை உள்ளது: தொடக்க நிலை, முக்கிய செயல், உச்ச நிலை, மீண்டும் திரும்புதல்.',
    understandEn: 'A joint angle matching for one split second cannot prove a phase—timing and full sequence both matter.',
    understandTa: 'ஒரு வினாடியில் கோணம் பொருந்துவது மட்டும் முழு இயக்க நிலையை நிரூபிக்காது; முழு வரிசையும் நேரமும் அவசியம்.',
    exploreEn: 'Use the timeline markers below to jump between start, bottom/peak, and return moments.',
    exploreTa: 'தொடக்கம், உச்ச நிலை மற்றும் திரும்புதல் ஆகியவற்றுக்கு இடையே செல்ல காலவரிசைக் குறியீடுகளைத் தேர்வு செய்யுங்கள்.',
    rememberEn: 'Confirm how movement phases work together.',
    rememberTa: 'இயக்க நிலைகள் எவ்வாறு இணைந்து செயல்படுகின்றன என்பதைச் சரிபாருங்கள்.',
    refTitle: 'Motor Control & Movement Phases',
    refSource: 'Thiran Sports Intelligence Guide',
    q1: {
      id: 'L003-q1',
      prompt: { 'en-IN': 'Which sequence represents a complete squat cycle?', 'ta-IN': 'முழுமையான ஸ்குவாட் சுழற்சி எது?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Standing -> Lowering -> Return to standing', 'ta-IN': 'நிற்றல் -> இறங்குதல் -> மீண்டும் நிற்றல்' } },
        { id: 'b', label: { 'en-IN': 'Lowering only', 'ta-IN': 'இறங்குதல் மட்டும்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Both the movement excursion and controlled return are required to complete a cycle.',
        'ta-IN': 'இறங்கி மீண்டும் தொடக்க நிலைக்குத் திரும்பினால்தான் ஒரு முழு சுழற்சி ஆகும்.',
      },
    },
    q2: {
      id: 'L003-q2',
      prompt: { 'en-IN': 'Can one matching joint angle alone prove a full repetition?', 'ta-IN': 'ஒரே ஒரு கோணம் பொருந்துவது மட்டும் முழு எண்ணிக்கையை நிரூபிக்குமா?' },
      options: [
        { id: 'a', label: { 'en-IN': 'No — sequence, timing, and visibility are also required', 'ta-IN': 'இல்லை — வரிசை, நேரம் மற்றும் தெளிவும் அவசியம்' } },
        { id: 'b', label: { 'en-IN': 'Yes — angle alone is enough', 'ta-IN': 'ஆம் — கோணம் மட்டுமே போதும்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Thiran’s evidence policy treats angles strictly as supporting parameters.',
        'ta-IN': 'திறன் கொள்கையின்படி கோணங்கள் துணை அளவுகள் மட்டுமே.',
      },
    },
  },
  {
    id: 'L004',
    category: 'Assessment Concepts',
    minutes: 4,
    visualType: 'timeline',
    visualAssetId: 'pushup',
    titleEn: 'Understanding repetition detection',
    titleTa: 'மீண்டும் செய்தல் எண்ணிக்கையைப் புரிந்துகொள்ளுதல்',
    descEn: 'See how Thiran distinguishes valid, incomplete, and unassessable attempts.',
    descTa: 'சரியான, முழுமையடையாத மற்றும் மதிப்பிட முடியாத முயற்சிகளைத் திறன் எவ்வாறு பிரிக்கிறது.',
    seeEn: 'Thiran tracks three clear outcomes: Valid (complete & visible), Review/Incomplete, and Unassessable (tracking lost).',
    seeTa: 'சரியான முயற்சி, முழுமையடையாத முயற்சி, மதிப்பிட முடியாதது என மூன்று முடிவுகள் தெளிவாகப் பிரிக்கப்படுகின்றன.',
    understandEn: 'A brief dwell filter avoids double-counting tiny camera jitters while keeping real repetitions smooth.',
    understandTa: 'சிறிய கேமரா அதிர்வுகளால் இரட்டை எண்ணிக்கை ஏற்படுவதைத் தடுக்கக் குறுகிய நிலைப்புச் சோதனை பயன்படுகிறது.',
    exploreEn: 'Notice how pausing and resuming preserves your exact valid count without resetting to zero.',
    exploreTa: 'இடைநிறுத்தித் தொடர்ந்தாலும் உங்கள் சரியான எண்ணிக்கை பூஜ்ஜியமாக மாறாமல் பாதுகாக்கப்படுகிறது.',
    rememberEn: 'Test your understanding of repetition counting fairness.',
    rememberTa: 'எண்ணிக்கை நியாயத்தைப் பற்றிய கேள்விகளுக்குப் பதிலளிக்கவும்.',
    refTitle: 'MonoFusion ExerciseRuntime Specification',
    refSource: 'Thiran Core Engine v1.2',
    q1: {
      id: 'L004-q1',
      prompt: { 'en-IN': 'If you pause mid-session and resume properly, what happens to valid reps?', 'ta-IN': 'இடைநிறுத்திச் சரியாகத் தொடர்ந்தால் சரியான எண்ணிக்கை என்னவாகும்?' },
      options: [
        { id: 'a', label: { 'en-IN': 'They are preserved and continue from the same count', 'ta-IN': 'பாதுகாக்கப்பட்டு அதே எண்ணிக்கையிலிருந்து தொடரும்' } },
        { id: 'b', label: { 'en-IN': 'They reset back to zero', 'ta-IN': 'பூஜ்ஜியத்திற்கு மீட்டமைக்கப்படும்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Only an unfinished partial rep during an interruption is discarded; completed reps stay saved.',
        'ta-IN': 'தடையின்போது நடந்த அரை முயற்சி மட்டுமே நீக்கப்படும்; முடிந்த எண்ணிக்கைகள் பாதுகாக்கப்படும்.',
      },
    },
    q2: {
      id: 'L004-q2',
      prompt: { 'en-IN': 'When someone walks in front of the camera mid-rep, how is it labeled?', 'ta-IN': 'முயற்சியின் போது கேமராவை யாராவது மறைத்தால் அது எவ்வாறு குறிக்கப்படும்?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Unassessable (missing evidence)', 'ta-IN': 'மதிப்பிட முடியாதது (ஆதாரம் இல்லை)' } },
        { id: 'b', label: { 'en-IN': 'Bad form mistake', 'ta-IN': 'தவறான வடிவம்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Missing visibility is never blamed on the athlete as poor form.',
        'ta-IN': 'காட்சி மறைந்தது வீரரின் தவறான பயிற்சியாகக் கருதப்படாது.',
      },
    },
  },
  {
    id: 'L005',
    category: 'Camera Setup',
    minutes: 3,
    visualType: 'interactive-card',
    visualAssetId: 'sprint',
    titleEn: 'Camera setup and framing',
    titleTa: 'கேமரா அமைப்பு மற்றும் காட்சி வரம்பு',
    descEn: 'Place your phone once so your head, hips, knees, and feet stay cleanly visible.',
    descTa: 'தலை முதல் கால் வரை தெளிவாகத் தெரியும்படி கைபேசியை எளிதாக அமைப்பது எப்படி.',
    seeEn: 'Prop the phone waist-high on a stable chair, bench, or tripod about 2 to 3 meters away.',
    seeTa: 'சுமார் 2 முதல் 3 மீட்டர் தூரத்தில் இடுப்பு உயரத்தில் அசையாத மேசை அல்லது ஸ்டாண்டில் கைபேசியை வைக்கவும்.',
    understandEn: 'Face toward the brightest light source—avoid standing with a bright window directly behind you.',
    understandTa: 'வெளிச்சம் உங்கள் முன்புறம் படும்படி நில்லுங்கள்; பிரகாசமான ஜன்னலைப் பின்புறம் வைத்துக்கொள்ளாதீர்கள்.',
    exploreEn: 'Use side view for squats, push-ups, and sprints so bend angles stay easy to see.',
    exploreTa: 'ஸ்குவாட், புஷ்-அப், ஓட்டம் ஆகியவற்றிற்குப் பக்கவாட்டுக் காட்சி கோணங்களைத் தெளிவாகக் காட்டும்.',
    rememberEn: 'Check two quick setup tips before your next practice.',
    rememberTa: 'அடுத்த பயிற்சிக்கு முன் இரு அமைப்பு விதிகளை நினைவுபடுத்திக் கொள்ளுங்கள்.',
    refTitle: 'Thiran Camera Framing Heuristics',
    refSource: 'Thiran Camera Setup Guide',
    q1: {
      id: 'L005-q1',
      prompt: { 'en-IN': 'Where should the brightest light come from when filming?', 'ta-IN': 'பயிற்சி பதிவு செய்யும்போது வெளிச்சம் எங்கிருந்து வர வேண்டும்?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Facing the athlete', 'ta-IN': 'வீரரின் முன்புறத்திலிருந்து' } },
        { id: 'b', label: { 'en-IN': 'Directly behind the athlete', 'ta-IN': 'வீரரின் பின்புறத்திலிருந்து' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Backlighting creates dark silhouettes that reduce landmark clarity.',
        'ta-IN': 'பின்புற வெளிச்சம் உடலை இருட்டாக்கிப் புள்ளிகளின் தெளிவைக் குறைக்கும்.',
      },
    },
    q2: {
      id: 'L005-q2',
      prompt: { 'en-IN': 'Why keep the camera stationary on a bench or tripod?', 'ta-IN': 'கேமராவை அசையாமல் மேசையில் வைப்பது ஏன்?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Camera shake blurs landmarks and interrupts tracking', 'ta-IN': 'அதிர்வு காட்சியை மங்கலாக்கிக் கண்காணிப்பைத் தடைசெய்யும்' } },
        { id: 'b', label: { 'en-IN': 'To make the video file larger', 'ta-IN': 'காணொளி அளவைப் பெரிதாக்க' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'A steady frame helps background stability checks and consistent angle readings.',
        'ta-IN': 'நிலையான கேமரா துல்லியமான கோணக் கணிப்புக்கு உதவுகிறது.',
      },
    },
  },
  {
    id: 'L006',
    category: 'Evidence & Review',
    minutes: 4,
    visualType: 'timeline',
    visualAssetId: 'vertical_jump',
    titleEn: 'Understanding movement evidence',
    titleTa: 'இயக்க ஆதாரத்தைப் புரிந்துகொள்ளுதல்',
    descEn: 'Read timestamps, reason codes, and timeline markers like a coach.',
    descTa: 'நேர முத்திரை, காரணக் குறியீடுகள் மற்றும் காலவரிசைக் குறியீடுகளைப் பயிற்சியாளரைப் போல் படியுங்கள்.',
    seeEn: 'Every counted or flagged moment creates an evidence marker pointing to the exact time window.',
    seeTa: 'ஒவ்வொரு எண்ணப்பட்ட அல்லது குறிக்கப்பட்ட நிகழ்வும் சரியான நேரப் பகுதியைக் காட்டும் ஆதாரத்தை உருவாக்குகிறது.',
    understandEn: 'Evidence receipts record the protocol version, observed reason code, and limitations—never raw video uploads.',
    understandTa: 'ஆதாரப் பதிவுகள் விதிமுறைப் பதிப்பு, காரணக் குறியீடு, வரம்புகளை மட்டுமே சேமிக்கும்; மூலக் காணொளியை அல்ல.',
    exploreEn: 'Click any marker on the timeline to read what happened, why it matters, and what to try next.',
    exploreTa: 'காலவரிசையில் உள்ள எந்தக் குறியீட்டையும் கிளிக் செய்து விளக்கத்தைப் படியுங்கள்.',
    rememberEn: 'Check what makes an evidence receipt trustworthy.',
    rememberTa: 'நம்பகமான ஆதாரப் பதிவின் முக்கியப் பண்புகளைச் சரிபாருங்கள்.',
    refTitle: 'Explainable Movement Receipts',
    refSource: 'Thiran Evidence Specification',
    q1: {
      id: 'L006-q1',
      prompt: { 'en-IN': 'What does selecting a timeline marker let you inspect?', 'ta-IN': 'காலவரிசைக் குறியீட்டைத் தேர்வு செய்தால் என்ன பார்க்கலாம்?' },
      options: [
        { id: 'a', label: { 'en-IN': 'The exact timestamp, reason message, and movement frame', 'ta-IN': 'சரியான நேரம், காரணச் செய்தி மற்றும் இயக்கக் காட்சி' } },
        { id: 'b', label: { 'en-IN': 'Only a random letter grade', 'ta-IN': 'வெறும் சீரற்ற தரம் மட்டும்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Transparent timestamps help athletes and coaches inspect real evidence together.',
        'ta-IN': 'நேர முத்திரைகள் உண்மையான இயக்கத்தைச் சரிபார்க்க உதவுகின்றன.',
      },
    },
    q2: {
      id: 'L006-q2',
      prompt: { 'en-IN': 'Does an evidence receipt list limitations?', 'ta-IN': 'ஆதாரப் பதிவில் வரம்புகள் குறிப்பிடப்படுமா?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Yes — it clearly notes provisional 2D camera limits', 'ta-IN': 'ஆம் — 2D கேமரா வரம்புகளைத் தெளிவாகக் குறிப்பிடும்' } },
        { id: 'b', label: { 'en-IN': 'No — it claims perfection', 'ta-IN': 'இல்லை — குறைகள் இல்லையெனக் கூறும்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Stating limits openly builds trust for schools, parents, and coaches.',
        'ta-IN': 'வரம்புகளைத் தெளிவாகக் கூறுவது நம்பிக்கையை வளர்க்கிறது.',
      },
    },
  },
  {
    id: 'L007',
    category: 'Movement Concepts',
    minutes: 3,
    visualType: '3d-model',
    visualAssetId: 'squat',
    titleEn: 'Exploring balance',
    titleTa: 'சமநிலையை ஆராய்தல்',
    descEn: 'Understand center of mass, base of support, and steady single-leg control.',
    descTa: 'மைய ஈர்ப்புப் புள்ளி, ஆதரவு அடித்தளம் மற்றும் ஒற்றைக்கால் கட்டுப்பாட்டை அறிந்துகொள்ளுங்கள்.',
    seeEn: 'Balance feels easiest when your torso stays centered over your feet—your base of support.',
    seeTa: 'உங்கள் உடல் பாதங்களின் மையத்தில் நேராக இருக்கும்போது சமநிலை எளிதாக இருக்கும்.',
    understandEn: 'In Flamingo Balance or landings, gentle ankle and hip adjustments help keep you steady safely.',
    understandTa: 'ஃபிளமிங்கோ சமநிலை மற்றும் தரையிறங்கும் போது கணுக்கால், இடுப்பு சீரமைப்பு நிலைத்தன்மைக்கு உதவுகிறது.',
    exploreEn: 'Try the Flamingo Balance practice drill in the Fitness Battery tab at a comfortable pace.',
    exploreTa: 'உடற்தகுதி சோதனை தாவலில் உள்ள ஃபிளமிங்கோ சமநிலைப் பயிற்சியை மெதுவாக முயற்சித்துப் பாருங்கள்.',
    rememberEn: 'Answer two quick balance concept checks.',
    rememberTa: 'சமநிலை பற்றிய இரு கேள்விகளுக்குப் பதிலளிக்கவும்.',
    refTitle: 'Fundamental Movement Skills — Balance',
    refSource: 'School Physical Education Framework',
    q1: {
      id: 'L007-q1',
      prompt: { 'en-IN': 'What increases your base of support while standing?', 'ta-IN': 'நிற்கும்போது ஆதரவு அடித்தளத்தை எது அதிகரிக்கும்?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Placing feet comfortably shoulder-width apart', 'ta-IN': 'பாதங்களைத் தோள் அகலத்தில் வைத்தல்' } },
        { id: 'b', label: { 'en-IN': 'Keeping feet tightly crossed', 'ta-IN': 'பாதங்களைக் குறுக்காக வைத்தல்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'A slightly wider stance makes it easier to keep your center of mass steady.',
        'ta-IN': 'சற்று அகலமான நிலை மையப் புள்ளியை நிலையாக வைக்க உதவுகிறது.',
      },
    },
    q2: {
      id: 'L007-q2',
      prompt: { 'en-IN': 'Which everyday sport skill strongly uses dynamic balance?', 'ta-IN': 'இயக்க சமநிலையை அதிகம் பயன்படுத்தும் விளையாட்டுத் திறன் எது?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Landing after a jump or changing direction in kabaddi', 'ta-IN': 'குதித்துத் தரையிறங்குதல் அல்லது கபடியில் திசை மாறுதல்' } },
        { id: 'b', label: { 'en-IN': 'Sitting completely still', 'ta-IN': 'அசையாமல் உட்கார்ந்திருத்தல்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Dynamic balance supports safe turns, hops, and deceleration across many sports.',
        'ta-IN': 'திசை மாற்றம் மற்றும் பாதுகாப்பான தரையிறக்கத்திற்கு இயக்க சமநிலை அவசியம்.',
      },
    },
  },
  {
    id: 'L008',
    category: 'Movement Concepts',
    minutes: 3,
    visualType: 'interactive-card',
    visualAssetId: 'badminton',
    titleEn: 'Exploring coordination',
    titleTa: 'ஒருங்கிணைப்பை ஆராய்தல்',
    descEn: 'Discover how eyes, hands, and feet work together in rhythm.',
    descTa: 'கண்கள், கைகள் மற்றும் கால்கள் தாளத்துடன் எவ்வாறு இணைந்து செயல்படுகின்றன.',
    seeEn: 'Plate tapping, catching, dribbling, and badminton rallies all rely on smooth timing between eyes and limbs.',
    seeTa: 'தட்டுத் தட்டுதல், பந்து பிடித்தல், பேட்மிண்டன் ஆகியவை கண்-கை ஒருங்கிணைப்பைப் பயன்படுத்துகின்றன.',
    understandEn: 'Start slow to build accurate rhythm before trying faster speeds—clean patterns stay with you longer.',
    understandTa: 'வேகத்தைக் கூட்டும் முன் மெதுவாகத் தொடங்கிச் சரியான தாளத்தை வளர்ப்பது சிறந்தது.',
    exploreEn: 'Try the alternating Plate Tapping drill inside Fitness Battery or Assess.',
    exploreTa: 'உடற்தகுதி சோதனை அல்லது மதிப்பிடு பக்கத்தில் தட்டுத் தட்டுதல் பயிற்சியைச் செய்து பாருங்கள்.',
    rememberEn: 'Check your coordination concept understanding.',
    rememberTa: 'ஒருங்கிணைப்புக் கருத்துகளைச் சரிபாருங்கள்.',
    refTitle: 'Hand-Eye & Alternating Coordination',
    refSource: 'Youth Physical Literacy Guide',
    q1: {
      id: 'L008-q1',
      prompt: { 'en-IN': 'What does the Plate Tapping test practice?', 'ta-IN': 'தட்டுத் தட்டுதல் சோதனை எதைப் பயிற்சி செய்கிறது?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Alternating limb coordination and speed', 'ta-IN': 'மாற்றுக் கை ஒருங்கிணைப்பு மற்றும் வேகம்' } },
        { id: 'b', label: { 'en-IN': 'Long-distance running endurance', 'ta-IN': 'நீண்ட தூர ஓட்டத் தாங்குதிறன்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Alternating A and B taps safely measures timing and rhythm.',
        'ta-IN': 'A மற்றும் B இலக்குகளை மாற்றித் தட்டுவது தாளத்தையும் ஒருங்கிணைப்பையும் காட்டுகிறது.',
      },
    },
    q2: {
      id: 'L008-q2',
      prompt: { 'en-IN': 'Which approach builds coordination best?', 'ta-IN': 'ஒருங்கிணைப்பைச் சிறப்பாக வளர்க்கும் வழி எது?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Accurate rhythm first, gradual speed later', 'ta-IN': 'முதலில் சரியான தாளம், பின்னர் படிப்படியாக வேகம்' } },
        { id: 'b', label: { 'en-IN': 'Rushing blindly from the very first try', 'ta-IN': 'முதல் முயற்சியிலேயே அவசரமாகச் செய்தல்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Steady control helps your nervous system learn dependable timing.',
        'ta-IN': 'சீரான கட்டுப்பாடு நம்பகமான இயக்கத் தாளத்தைக் கற்றுத்தரும்.',
      },
    },
  },
  {
    id: 'L009',
    category: 'Evidence & Review',
    minutes: 4,
    visualType: 'skeleton',
    visualAssetId: 'pullup',
    titleEn: 'Understanding tracking confidence',
    titleTa: 'கண்காணிப்பு நம்பகத்தன்மையைப் புரிந்துகொள்ளுதல்',
    descEn: 'Recognize why camera confidence drops and how honest uncertainty protects fairness.',
    descTa: 'கேமரா நம்பகத்தன்மை ஏன் குறைகிறது; நேர்மையான எச்சரிக்கை எவ்வாறு நியாயத்தைப் பாதுகாக்கிறது.',
    seeEn: 'Each detected landmark carries a visibility and presence estimate—bright joints mean clearer sightlines.',
    seeTa: 'ஒவ்வொரு புள்ளிக்கும் தெளிவு மதிப்பு உள்ளது; பிரகாசமான புள்ளிகள் தெளிவான காட்சியைக் காட்டுகின்றன.',
    understandEn: 'Shadows, loose clothing, overlapping players, or quick camera pans can temporarily lower confidence.',
    understandTa: 'நிழல், பிற நபர்கள் குறுக்கிடுவது, விரைவான கேமரா அசைவு ஆகியவை நம்பகத்தன்மையைக் குறைக்கலாம்.',
    exploreEn: 'When confidence drops, Thiran pauses counting and highlights the uncertain window in amber.',
    exploreTa: 'நம்பகத்தன்மை குறையும் போது திறன் எண்ணிக்கையை நிறுத்தி மஞ்சள் நிறத்தில் எச்சரிக்கும்.',
    rememberEn: 'Check how you should interpret low-confidence intervals.',
    rememberTa: 'குறைந்த நம்பகத்தன்மைப் பகுதிகளை எவ்வாறு புரிந்துகொள்வது?',
    refTitle: 'MonoTrust Confidence Gating',
    refSource: 'Thiran Core Documentation',
    q1: {
      id: 'L009-q1',
      prompt: { 'en-IN': 'What does an amber "uncertain" interval on the timeline mean?', 'ta-IN': 'காலவரிசையில் மஞ்சள் "நிச்சயமற்ற" பகுதி என்றால் என்ன?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Tracking evidence was unreliable and needs review', 'ta-IN': 'கண்காணிப்பு ஆதாரம் தெளிவாக இல்லை; சரிபார்ப்பு தேவை' } },
        { id: 'b', label: { 'en-IN': 'The athlete failed permanently', 'ta-IN': 'வீரர் நிரந்தரமாகத் தோல்வியடைந்தார்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Amber highlights uncertain camera conditions so you can re-check or repeat cleanly.',
        'ta-IN': 'மஞ்சள் நிறம் நிச்சயமற்ற காட்சி நிலைமையை மட்டுமே குறிக்கிறது.',
      },
    },
    q2: {
      id: 'L009-q2',
      prompt: { 'en-IN': 'Which condition most commonly lowers landmark confidence?', 'ta-IN': 'எந்த நிலைமை புள்ளி நம்பகத்தன்மையைப் பொதுவாகக் குறைக்கும்?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Low lighting or someone stepping in front of the lens', 'ta-IN': 'குறைந்த வெளிச்சம் அல்லது கேமரா முன் யாராவது வருவது' } },
        { id: 'b', label: { 'en-IN': 'Drinking water before warming up', 'ta-IN': 'பயிற்சிக்கு முன் தண்ணீர் குடிப்பது' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Clear lighting and unobstructed framing keep confidence steady.',
        'ta-IN': 'நல்ல வெளிச்சமும் தடையற்ற காட்சியும் நம்பகத்தன்மையை உயர்த்தும்.',
      },
    },
  },
  {
    id: 'L010',
    category: 'Sports Exploration',
    minutes: 3,
    visualType: 'interactive-card',
    visualAssetId: 'football',
    titleEn: 'Exploring different sports',
    titleTa: 'பல்வேறு விளையாட்டுகளை ஆராய்தல்',
    descEn: 'Follow your curiosity across sports that share rhythm, balance, and agility.',
    descTa: 'தாளம், சமநிலை மற்றும் சுறுசுறுப்பு பகிரும் விளையாட்டுகளை ஆர்வத்துடன் ஆராயுங்கள்.',
    seeEn: 'Every sport mixes basic skills—running, jumping, aiming, balancing, and reacting to teammates.',
    seeTa: 'ஓட்டம், குதிப்பு, இலக்கு, சமநிலை போன்ற அடிப்படைத் திறன்களே பல விளையாட்டுகளில் மீண்டும் வருகின்றன.',
    understandEn: 'Thiran encourages interest-led exploration: trying cricket, kabaddi, badminton, or athletics is about joy and growth, never fixed labels.',
    understandTa: 'குறிப்பிட்ட முத்திரைகளுக்குப் பதிலாக உங்கள் ஆர்வத்தின் அடிப்படையில் பல விளையாட்டுகளை முயற்சிப்பதே திறனின் நோக்கம்.',
    exploreEn: 'Open the Sports SkillGraph below to see how one movement concept connects to multiple sports.',
    exploreTa: 'ஒரு இயக்கக் கருத்து பல விளையாட்டுகளுடன் எவ்வாறு இணைகிறது என்பதைக் கீழுள்ள திறன் வரைபடத்தில் பாருங்கள்.',
    rememberEn: 'Check how Thiran approaches sports discovery.',
    rememberTa: 'விளையாட்டுக் கண்டறிதல் குறித்த திறன் அணுகுமுறையைச் சரிபாருங்கள்.',
    refTitle: 'Multi-Sport Interest-Led Exploration',
    refSource: 'Thiran SkillGraph Principles',
    q1: {
      id: 'L010-q1',
      prompt: { 'en-IN': 'How should students choose a new sport to explore?', 'ta-IN': 'மாணவர்கள் புதிய விளையாட்டை எவ்வாறு தேர்வு செய்யலாம்?' },
      options: [
        { id: 'a', label: { 'en-IN': 'By curiosity, space, and enjoyment of shared skills', 'ta-IN': 'ஆர்வம், கிடைக்கும் இடம் மற்றும் விருப்பத்தைப் பொறுத்து' } },
        { id: 'b', label: { 'en-IN': 'By a short camera test labeling talent forever', 'ta-IN': 'குறுகிய கேமரா சோதனையின் நிரந்தர முத்திரையால்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'A short camera session can never predict lifelong sporting potential.',
        'ta-IN': 'ஒரு குறுகிய கேமரா அமர்வு வாழ்நாள் விளையாட்டுத் திறனைக் கணிக்க முடியாது.',
      },
    },
    q2: {
      id: 'L010-q2',
      prompt: { 'en-IN': 'Which shared skill connects badminton, football, and kabaddi?', 'ta-IN': 'பேட்மிண்டன், கால்பந்து மற்றும் கபடியை இணைக்கும் பொதுவான திறன் எது?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Agility and quick direction changes', 'ta-IN': 'சுறுசுறுப்பு மற்றும் விரைவான திசை மாற்றம்' } },
        { id: 'b', label: { 'en-IN': 'Swimming underwater', 'ta-IN': 'நீருக்குள் நீந்துதல்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Agility drills help across court, field, and mat sports.',
        'ta-IN': 'சுறுசுறுப்புப் பயிற்சிகள் பல விளையாட்டுகளுக்கும் பயனளிக்கும்.',
      },
    },
  },
  {
    id: 'L011',
    category: 'Personal Growth',
    minutes: 3,
    visualType: 'illustration',
    visualAssetId: 'cricket',
    titleEn: 'Understanding personal progress',
    titleTa: 'தனிப்பட்ட முன்னேற்றத்தைப் புரிந்துகொள்ளுதல்',
    descEn: 'Compare yourself gently with your own past sessions—not other young athletes.',
    descTa: 'மற்றவர்களுடன் ஒப்பிடாமல் உங்கள் முந்தைய அமர்வுகளுடன் முன்னேற்றத்தைப் பாருங்கள்.',
    seeEn: 'Your Progress timeline separates clearly labeled Sample sessions from your real personal practice.',
    seeTa: 'உங்கள் முன்னேற்றக் காலவரிசை மாதிரி அமர்வுகளைத் தனிப்பட்ட பயிற்சிகளிலிருந்து தெளிவாகப் பிரிக்கிறது.',
    understandEn: 'True learning shows up when a skill returns smoothly on another day—not only during one warm-up set.',
    understandTa: 'வேறொரு நாளிலும் திறன் சீராக வெளிப்படும்போதுதான் உண்மையான கற்றல் உறுதிப்படும்.',
    exploreEn: 'Notice how recommendations explain exactly why a revision lesson is suggested.',
    exploreTa: 'ஏன் ஒரு மறுபார்வைப் பாடம் பரிந்துரைக்கப்படுகிறது என்பதைக் கற்றல் பரிந்துரைகள் விளக்குகின்றன.',
    rememberEn: 'Check healthy progress tracking habits.',
    rememberTa: 'ஆரோக்கியமான முன்னேற்றப் பழக்கங்களைச் சரிபாருங்கள்.',
    refTitle: 'Self-Referenced Motor Learning',
    refSource: 'Thiran Learning Intelligence Guide',
    q1: {
      id: 'L011-q1',
      prompt: { 'en-IN': 'What is the healthiest baseline to compare progress against?', 'ta-IN': 'முன்னேற்றத்தை ஒப்பிட மிகவும் ஆரோக்கியமான அடிப்படை எது?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Your own earlier sessions under similar conditions', 'ta-IN': 'ஒத்த சூழ்நிலையில் உங்கள் முந்தைய அமர்வுகள்' } },
        { id: 'b', label: { 'en-IN': 'Comparing different children’s bodies', 'ta-IN': 'மற்ற குழந்தைகளின் உடல் அமைப்புடன் ஒப்பிடுதல்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Every young person grows at their own pace; self-referenced comparisons encourage steady confidence.',
        'ta-IN': 'ஒவ்வொருவரும் தங்கள் வேகத்திலேயே வளர்கிறார்கள்; தனிப்பட்ட ஒப்பீடு தன்னம்பிக்கையை வளர்க்கும்.',
      },
    },
    q2: {
      id: 'L011-q2',
      prompt: { 'en-IN': 'Should sample sessions be mixed silently into personal history?', 'ta-IN': 'மாதிரி அமர்வுகளைத் தனிப்பட்ட வரலாற்றுடன் மறைத்து கலக்கலாமா?' },
      options: [
        { id: 'a', label: { 'en-IN': 'No — sample and personal records must stay visibly distinct', 'ta-IN': 'இல்லை — மாதிரி மற்றும் தனிப்பட்ட பதிவுகள் தனித்தனியே தெரிய வேண்டும்' } },
        { id: 'b', label: { 'en-IN': 'Yes — mix everything together', 'ta-IN': 'ஆம் — அனைத்தையும் சேர்த்துக் கலக்கலாம்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Clear labeling ensures honest, trustworthy personal records.',
        'ta-IN': 'தெளிவான பிரிப்பு நேர்மையான தனிப்பட்ட பதிவுகளை உறுதி செய்கிறது.',
      },
    },
  },
  {
    id: 'L012',
    category: 'Privacy & Safety',
    minutes: 3,
    visualType: 'interactive-card',
    visualAssetId: 'sprint',
    titleEn: 'Camera privacy and data control',
    titleTa: 'கேமரா தனியுரிமை மற்றும் தரவு கட்டுப்பாடு',
    descEn: 'Understand consent, local processing, minor safety, and erasing your data.',
    descTa: 'அனுமதி, உள்ளூர் செயலாக்கம், குழந்தைகள் பாதுகாப்பு மற்றும் தரவை நீக்கும் உரிமை.',
    seeEn: 'Thiran never opens your camera until you explicitly tap Start Camera—and stops tracks immediately when you leave.',
    seeTa: 'நீங்கள் தொடங்கும் வரை கேமரா திறக்கப்படாது; வெளியேறியவுடன் கேமரா உடனடியாக நிறுத்தப்படும்.',
    understandEn: 'Only numeric scores and summaries are saved locally. Minor accounts require guardian consent before sharing with coaches.',
    understandTa: 'எண்ணிக்கை மற்றும் சுருக்கங்கள் மட்டுமே சேமிக்கப்படும். சிறுவர் தகவல்களைப் பகிரப் பெற்றோர் அனுமதி அவசியம்.',
    exploreEn: 'Visit Privacy & DPDP in the footer anytime to inspect policies or erase local records.',
    exploreTa: 'தனியுரிமைக் கொள்கையைப் பார்க்க அல்லது உள்ளூர் தரவை நீக்க அடிக்குறிப்பில் உள்ள Privacy & DPDP பக்கத்தைப் பாருங்கள்.',
    rememberEn: 'Confirm the core privacy guarantees of Thiran AI.',
    rememberTa: 'திறன் AI-இன் முக்கியத் தனியுரிமை உறுதிமொழிகளைச் சரிபாருங்கள்.',
    refTitle: 'Digital Personal Data Protection Principles',
    refSource: 'Thiran Privacy & DPDP Roadmap',
    q1: {
      id: 'L012-q1',
      prompt: { 'en-IN': 'Does a coach automatically get access to every student’s session?', 'ta-IN': 'பயிற்சியாளருக்கு அனைத்து மாணவர்களின் அமர்வுகளும் தானாகக் கிடைக்குமா?' },
      options: [
        { id: 'a', label: { 'en-IN': 'No — explicit authorization and guardian consent are required', 'ta-IN': 'இல்லை — வெளிப்படையான அனுமதியும் பெற்றோர் ஒப்புதலும் அவசியம்' } },
        { id: 'b', label: { 'en-IN': 'Yes — everything is public by default', 'ta-IN': 'ஆம் — எல்லாம் பொதுவில் இருக்கும்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Data minimization and consent protect students and families.',
        'ta-IN': 'தரவு சுருக்கமும் வெளிப்படையான ஒப்புதலும் மாணவர்களைப் பாதுகாக்கின்றன.',
      },
    },
    q2: {
      id: 'L012-q2',
      prompt: { 'en-IN': 'When does the camera stop after a live assessment?', 'ta-IN': 'நேரடி மதிப்பீடு முடிந்த பிறகு கேமரா எப்போது நிறுத்தப்படும்?' },
      options: [
        { id: 'a', label: { 'en-IN': 'Immediately when you stop or leave the screen', 'ta-IN': 'நீங்கள் நிறுத்தும் அல்லது பக்கத்தை விட்டு வெளியேறும் உடனே' } },
        { id: 'b', label: { 'en-IN': 'It stays recording silently in the background', 'ta-IN': 'பின்னணியில் அமைதியாகப் பதிவு செய்யும்' } },
      ],
      correctOptionId: 'a',
      explanation: {
        'en-IN': 'Every media track is cleaned up automatically on stop or route exit.',
        'ta-IN': 'நிறுத்தும்போது அல்லது வெளியேறும்போது அனைத்து கேமரா இணைப்புகளும் உடனே துண்டிக்கப்படும்.',
      },
    },
  },
];

function buildLesson(bp: LessonBlueprint): Lesson {
  return validateLesson({
    id: bp.id,
    version: '1.0.0',
    title: { 'en-IN': bp.titleEn, 'ta-IN': bp.titleTa },
    description: { 'en-IN': bp.descEn, 'ta-IN': bp.descTa },
    category: bp.category,
    estimatedMinutes: bp.minutes,
    reviewStatus: 'sample',
    audioStatus: 'studio-pending',
    offlineAvailable: true,
    references: [
      {
        id: `${bp.id}-ref-1`,
        title: bp.refTitle,
        source: bp.refSource,
        ...(bp.refUrl ? { url: bp.refUrl } : {}),
      },
    ],
    steps: [
      {
        id: `${bp.id}-see`,
        stage: 'see',
        title: { 'en-IN': 'See — Observe the idea', 'ta-IN': 'பார்க்க — கருத்தைப் பாருங்கள்' },
        explanation: { 'en-IN': bp.seeEn, 'ta-IN': bp.seeTa },
        narration: { 'en-IN': bp.seeEn, 'ta-IN': bp.seeTa },
        visualType: bp.visualType,
        visualAssetId: bp.visualAssetId,
      },
      {
        id: `${bp.id}-understand`,
        stage: 'understand',
        title: { 'en-IN': 'Understand — How it works', 'ta-IN': 'புரிய — இது எவ்வாறு செயல்படுகிறது' },
        explanation: { 'en-IN': bp.understandEn, 'ta-IN': bp.understandTa },
        narration: { 'en-IN': bp.understandEn, 'ta-IN': bp.understandTa },
        visualType: bp.visualType,
        visualAssetId: bp.visualAssetId,
      },
      {
        id: `${bp.id}-explore`,
        stage: 'explore',
        title: { 'en-IN': 'Explore — Try interactively', 'ta-IN': 'ஆராய — செய்து பாருங்கள்' },
        explanation: { 'en-IN': bp.exploreEn, 'ta-IN': bp.exploreTa },
        narration: { 'en-IN': bp.exploreEn, 'ta-IN': bp.exploreTa },
        visualType: bp.visualType,
        visualAssetId: bp.visualAssetId,
        knowledgeCheck: bp.q1,
      },
      {
        id: `${bp.id}-remember`,
        stage: 'remember',
        title: { 'en-IN': 'Remember — Check your learning', 'ta-IN': 'நினைவுகூர — புரிதலைச் சரிபாருங்கள்' },
        explanation: { 'en-IN': bp.rememberEn, 'ta-IN': bp.rememberTa },
        narration: { 'en-IN': bp.rememberEn, 'ta-IN': bp.rememberTa },
        visualType: 'interactive-card',
        knowledgeCheck: bp.q2,
      },
    ],
  });
}

/** 12 Zod-validated bilingual sample lessons (24 total knowledge-check questions). */
export const SAMPLE_LESSONS: Lesson[] = BLUEPRINTS.map(buildLesson);

export function getLessonById(id: string): Lesson | undefined {
  return SAMPLE_LESSONS.find((l) => l.id === id);
}
