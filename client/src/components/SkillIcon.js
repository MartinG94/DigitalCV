import { createElement as h } from 'react';
import {
  ArrowLeftRight, BookOpenText, Bot, Boxes, Bug, ChartNoAxesCombined,
  ClipboardCheck, ClipboardList, CodeXml, Database, DatabaseSearch, DatabaseZap,
  FileCheck2, FileCode2, FlaskConical, Gauge, GitFork, Languages, Layers3,
  MessageSquareCode, MessagesSquare, MonitorSmartphone, PlugZap,
  UsersRound, Workflow
} from 'lucide-react';
import { BiLogoPostgresql } from 'react-icons/bi';
import { DiCss3Full, DiMsqlServer, DiScrum, DiVisualstudio } from 'react-icons/di';
import { GrOracle } from 'react-icons/gr';
import {
  SiAndroid, SiAngular, SiBootstrap, SiDjango, SiDocker, SiDotnet, SiExpress,
  SiFastapi, SiFastify, SiGit, SiGithub, SiGithubactions, SiHtml5, SiJavascript,
  SiJetpackcompose, SiJquery, SiKotlin, SiMarkdown, SiMaterialdesign, SiMermaid,
  SiModelcontextprotocol, SiNodedotjs, SiPython, SiReact,
  SiSequelize, SiTelegram, SiThreedotjs, SiTurso, SiTypescript, SiUml, SiVercel, SiVite
} from 'react-icons/si';
import { TbBrandCSharp, TbBrandMysql, TbBrandOpenai } from 'react-icons/tb';

// Estos Devicons tienen cuatro unidades de margen dentro del lienzo de 32 × 32.
const paddedIcons = new Set([DiCss3Full, DiMsqlServer, DiScrum, DiVisualstudio]);

function VisualBasic({ size, ...props }) {
  return h('svg', { ...props, width: size, height: size, viewBox: '0 0 24 24' },
    h('path', { d: 'M2 6l4 12h1L11 6m3 6h5a3 3 0 0 0 0-6h-5v12h5a3 3 0 0 0 0-6',
      fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinejoin: 'round' })
  );
}

// Aceptar variantes del panel como MySql, NodeJS y PL/SQL sin alterar la etiqueta.
function key(name) {
  return String(name).normalize('NFD').toLowerCase().replace(/[\p{M}\s._/-]/gu, '');
}

const icons = new Map();
function register(names, Icon, light, dark) {
  const style = light ? { '--icon-light': light, '--icon-dark': dark } : undefined;
  for (const name of names) icons.set(key(name), { Icon, style });
}

register(['ASP.NET Web Forms', 'ASP.NET', '.NET', '.NET Core'], SiDotnet, '#512bd4', '#b59cff');
register(['VB.NET', 'Visual Basic'], VisualBasic, '#5c359c', '#caacff');
register(['C#', 'CSharp'], TbBrandCSharp, '#7138a1', '#cc9afa');
register(['Node.js'], SiNodedotjs, '#39772a', '#82cf63');
register(['Express', 'Express.js'], SiExpress);
register(['Fastify'], SiFastify);
register(['Python'], SiPython, '#32689a', '#81bdf2');
register(['Django REST Framework', 'Django', 'DRF'], SiDjango, '#096343', '#62d99c');
register(['FastAPI'], SiFastapi, '#007f72', '#4bd6c6');
register(['APIs REST', 'API REST', 'REST API'], PlugZap);

register(['SQL'], Database);
register(['Oracle', 'Oracle SQL'], GrOracle, '#c72b21', '#ff766a');
register(['PL/SQL'], FileCode2, '#ad3824', '#ff977c');
register(['SQL Server', 'Microsoft SQL Server', 'MSSQL'], DiMsqlServer, '#b2312b', '#ff867e');
register(['MySQL'], TbBrandMysql, '#006187', '#67cdf5');
register(['PostgreSQL', 'Postgres'], BiLogoPostgresql, '#336791', '#8fc7fa');
register(['Turso', 'Turso / libSQL', 'libSQL'], SiTurso, '#087571', '#50ead0');
register(['Procedimientos almacenados'], DatabaseZap);
register(['Optimización de consultas'], Gauge);
register(['Modelado relacional'], GitFork);
register(['Consultas', 'Toad for Oracle'], DatabaseSearch);
register(['Reportes'], ChartNoAxesCombined);

register(['JavaScript', 'JS'], SiJavascript, '#977000', '#f7df1e');
register(['TypeScript', 'TS'], SiTypescript, '#2264ae', '#68adff');
register(['React', 'React.js', 'React Native'], SiReact, '#007c9f', '#61dafb');
register(['Angular', 'AngularJS'], SiAngular, '#ce0047', '#ff568b');
register(['HTML5', 'HTML'], SiHtml5, '#bf3d17', '#ff815a');
register(['CSS3', 'CSS'], DiCss3Full, '#196ab2', '#72bfff');
register(['Bootstrap'], SiBootstrap, '#7024da', '#b88aff');
register(['jQuery'], SiJquery, '#0866a0', '#71c6ff');
register(['AJAX'], ArrowLeftRight);
register(['Three.js'], SiThreedotjs);
register(['Vite'], SiVite, '#703acd', '#b591ff');
register(['Android'], SiAndroid, '#237947', '#55dd92');
register(['Kotlin'], SiKotlin, '#8044d9', '#b68bff');
register(['Jetpack Compose'], SiJetpackcompose, '#1968b5', '#73b7ff');
register(['Material 3', 'Material Design 3'], SiMaterialdesign, '#65558f', '#c9b8fa');

register(['Ingeniería de prompts', 'Prompting'], MessageSquareCode);
register(['Diseño de habilidades para agentes de IA'], Bot);
register(['Gestión de contexto'], Layers3);
register(['Evaluación de respuestas'], FileCheck2);
register(['Codex', 'OpenAI Codex'], TbBrandOpenai);
register(['MCP', 'Model Context Protocol'], SiModelcontextprotocol);
register(['Relevamiento de requisitos'], ClipboardList);
register(['Modelado de dominio'], Boxes);
register(['UML'], SiUml);
register(['BPMN'], Workflow);
register(['Pruebas funcionales'], ClipboardCheck);
register(['Pruebas automatizadas'], FlaskConical);
register(['Documentación técnica'], BookOpenText);
register(['Scrum'], DiScrum);
register(['Debugging'], Bug);
register(['Responsive design'], MonitorSmartphone);
register(['Trabajo colaborativo'], UsersRound);

register(['Visual Studio'], DiVisualstudio, '#763cb0', '#c998ff');
register(['Git'], SiGit, '#c83d21', '#ff775d');
register(['GitHub'], SiGithub);
register(['GitHub Actions'], SiGithubactions, '#1667cb', '#74baff');
register(['Docker'], SiDocker, '#0469b6', '#53b5ff');
register(['Vercel'], SiVercel);
register(['Markdown'], SiMarkdown);
register(['Mermaid'], SiMermaid, '#bd1660', '#ff75ab');
register(['Sequelize'], SiSequelize, '#166bb9', '#6db9ff');
register(['Telegram'], SiTelegram, '#0075aa', '#55c7ff');
register(['Español nativo'], MessagesSquare);
register(['Inglés básico'], Languages);

export function SkillIcon({ skill }) {
  const { Icon, style } = icons.get(key(skill)) ?? { Icon: CodeXml };
  const props = paddedIcons.has(Icon) ? { viewBox: '4 4 24 24' } : {};
  return h(Icon, { ...props, className: 'skill-icon', style, size: '1.25em', 'aria-hidden': true, focusable: false });
}
