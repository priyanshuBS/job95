/**
 * Skill extraction against a maintained list. Each entry: canonical name + optional
 * alias patterns. Matching is case-insensitive with custom boundaries so that
 * "C++", "C#", ".NET" and "Node.js" work.
 */

type SkillDef = [name: string, ...aliases: string[]];

// prettier-ignore
const SKILL_DEFS: SkillDef[] = [
  // languages
  ["Python"], ["Java"], ["JavaScript", "javascript", "js"], ["TypeScript", "typescript"], ["Go", "go", "golang"], ["Rust"],
  ["C++", "c\\+\\+", "cpp"], ["C#", "c#", "csharp"], ["C", "c programming", "c language"], ["Kotlin"], ["Swift"], ["Objective-C", "objective-c", "obj-c"],
  ["Ruby"], ["PHP"], ["Scala"], ["Elixir"], ["Erlang"], ["Haskell"], ["Clojure"], ["Dart"], ["R", "r programming", "r language"],
  ["Perl"], ["Lua"], ["Julia"], ["MATLAB"], ["Groovy"], ["Bash", "bash", "shell scripting"], ["PowerShell"], ["Solidity"], ["SQL"], ["PL/SQL", "pl/sql", "plsql"],
  ["COBOL"], ["Verilog"], ["VHDL"], ["SystemVerilog"], ["Assembly"],
  // frontend
  ["React", "react", "react\\.js", "reactjs"], ["Next.js", "next\\.js", "nextjs"], ["Angular", "angular", "angularjs"], ["Vue", "vue", "vue\\.js", "vuejs"],
  ["Svelte"], ["Redux"], ["HTML", "html", "html5"], ["CSS", "css", "css3"], ["Sass", "sass", "scss"], ["Tailwind", "tailwind", "tailwindcss"], ["jQuery"],
  ["Webpack"], ["Vite"], ["GraphQL"], ["Storybook"], ["Three.js", "three\\.js"], ["WebRTC"], ["WebAssembly", "webassembly", "wasm"],
  // mobile
  ["Android"], ["iOS", "ios"], ["React Native", "react native"], ["Flutter"], ["SwiftUI"], ["Jetpack Compose", "jetpack compose"], ["Xamarin"],
  // backend
  ["Node.js", "node\\.js", "nodejs", "node"], ["Express", "express\\.js", "expressjs"], ["NestJS", "nestjs"], ["Django"], ["Flask"], ["FastAPI"],
  ["Spring", "spring", "spring boot", "springboot"], ["Hibernate"], [".NET", "\\.net", "dotnet", "asp\\.net"], ["Rails", "rails", "ruby on rails"], ["Laravel"],
  ["gRPC", "grpc"], ["REST", "rest api", "restful", "rest apis"], ["Microservices", "microservices", "micro-services"], ["Kafka", "kafka", "apache kafka"],
  ["RabbitMQ"], ["Celery"], ["Redis"], ["Memcached"], ["Nginx"], ["Elasticsearch", "elasticsearch", "elastic search", "opensearch"], ["Solr"],
  ["WebSockets", "websockets?"], ["OAuth", "oauth", "oauth2"], ["Distributed Systems", "distributed systems"], ["System Design", "system design"],
  // databases
  ["PostgreSQL", "postgresql", "postgres"], ["MySQL"], ["MongoDB", "mongodb", "mongo"], ["Cassandra"], ["DynamoDB"], ["SQLite"], ["Oracle", "oracle db", "oracle database"],
  ["SQL Server", "sql server", "mssql"], ["MariaDB"], ["Neo4j"], ["CockroachDB"], ["ClickHouse"], ["Couchbase"], ["Firebase"], ["Supabase"], ["HBase"],
  // cloud & devops
  ["AWS", "aws", "amazon web services"], ["GCP", "gcp", "google cloud"], ["Azure", "azure", "microsoft azure"], ["Docker"], ["Kubernetes", "kubernetes", "k8s"],
  ["Terraform"], ["Ansible"], ["Helm"], ["Jenkins"], ["GitHub Actions", "github actions"], ["GitLab CI", "gitlab ci", "gitlab"], ["CircleCI"], ["ArgoCD", "argocd", "argo cd"],
  ["Prometheus"], ["Grafana"], ["Datadog"], ["New Relic", "new relic"], ["Splunk"], ["ELK", "elk stack", "elk"], ["Linux", "linux", "unix"],
  ["CI/CD", "ci/cd", "ci-cd", "continuous integration"], ["Serverless", "serverless", "aws lambda", "lambda"], ["CloudFormation"], ["Pulumi"], ["Istio"],
  ["EC2"], ["S3"], ["Lambda"], ["EKS"], ["GKE"], ["Cloudflare"], ["Vercel"], ["Heroku"], ["OpenShift"], ["Vault", "hashicorp vault"],
  // data
  ["Spark", "spark", "apache spark", "pyspark"], ["Hadoop"], ["Hive"], ["Airflow", "airflow", "apache airflow"], ["dbt"], ["Snowflake"], ["BigQuery"],
  ["Redshift"], ["Databricks"], ["Flink", "flink", "apache flink"], ["Presto", "presto", "trino"], ["Kinesis"], ["Pandas"], ["NumPy", "numpy"],
  ["Tableau"], ["Power BI", "power bi", "powerbi"], ["Looker"], ["Metabase"], ["Excel", "excel", "ms excel", "advanced excel"], ["ETL"], ["Data Warehousing", "data warehouse", "data warehousing"],
  ["Data Modeling", "data modeling", "data modelling"], ["Statistics", "statistics", "statistical"], ["A/B Testing", "a/b testing", "ab testing", "experimentation"],
  // ML / AI
  ["Machine Learning", "machine learning", "ml"], ["Deep Learning", "deep learning"], ["TensorFlow"], ["PyTorch"], ["Keras"], ["scikit-learn", "scikit-learn", "sklearn"],
  ["NLP", "nlp", "natural language processing"], ["Computer Vision", "computer vision", "opencv"], ["LLM", "llms?", "large language models?"], ["Generative AI", "generative ai", "genai", "gen ai"],
  ["LangChain"], ["RAG", "rag", "retrieval augmented generation"], ["Hugging Face", "hugging ?face", "transformers"], ["MLOps"], ["XGBoost"], ["CUDA"], ["Reinforcement Learning", "reinforcement learning"],
  ["Prompt Engineering", "prompt engineering"], ["Vector Databases", "vector databases?", "pinecone", "weaviate", "pgvector"],
  // testing
  ["Selenium"], ["Cypress"], ["Playwright"], ["Jest"], ["JUnit"], ["pytest"], ["Appium"], ["Postman"], ["JMeter"], ["Cucumber"], ["TestNG"], ["Mocha"],
  // security
  ["OWASP"], ["SIEM"], ["Penetration Testing", "penetration testing", "pentesting"], ["IAM"], ["SOC 2", "soc ?2"], ["ISO 27001", "iso ?27001"], ["Cryptography"],
  // tools & practices
  ["Git", "git"], ["Jira"], ["Agile", "agile", "scrum"], ["Figma"], ["Sketch"], ["Adobe XD", "adobe xd"], ["Photoshop"], ["Illustrator"],
  ["Salesforce"], ["SAP"], ["ServiceNow"], ["Zendesk"], ["HubSpot"], ["Workday"], ["Shopify"], ["Stripe"],
  ["Blockchain"], ["Web3"], ["Ethereum"], ["Unity"], ["Unreal Engine", "unreal"], ["OpenGL"], ["Embedded C", "embedded c"], ["RTOS"], ["FPGA"], ["ARM"],
  ["Networking", "tcp/ip", "networking"], ["DNS"], ["HTTP"], ["Multithreading", "multithreading", "concurrency"], ["Data Structures", "data structures", "dsa", "algorithms"],
  ["OOP", "oop", "object oriented", "object-oriented"], ["Design Patterns", "design patterns"], ["Event-Driven", "event-driven", "event driven"],
];

type Compiled = { name: string; re: RegExp };

function esc(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const COMPILED: Compiled[] = SKILL_DEFS.map(([name, ...aliases]) => {
  // Aliases are regex sources; with no aliases, the escaped canonical name is used.
  const sources = aliases.length ? aliases : [esc(name.toLowerCase())];
  // Custom boundaries: a "word" here may include + # . / -
  return { name, re: new RegExp(`(?<![\\w+#.\\/-])(?:${sources.join("|")})(?![\\w+#-]|\\.[a-z])`, "i") };
});

/** Very short / ambiguous aliases that only count in the title or a skills-ish context. */
const AMBIGUOUS = new Set(["Go", "R", "C", "REST", "Spring", "Express", "Node.js", "Swift", "Rust", "ARM", "Unity", "SAP", "Oracle", "Lambda", "Vault", "Excel", "HTTP", "DNS", "Git", "Ruby", "TypeScript", "JavaScript", "ML", "RAG", "Machine Learning", "Networking", "IAM", "ELK", "S3", "EC2", "Stripe", "Shopify", "Workday", "Salesforce", "Cloudflare", "Vercel", "Heroku", "Statistics", "Agile"]);

const SKILLS_CONTEXT = /(skills?|requirements?|qualifications?|experience\s+(with|in)|proficien|knowledge\s+of|familiar|expertise|tech\s*stack|stack|tools?|hands[\s-]?on|you\s+have|must\s+have|nice\s+to\s+have|what\s+you('|’)ll\s+need)/i;

export function extractSkills(title: string, description = "", max = 25): string[] {
  const found = new Set<string>();
  const desc = description.slice(0, 8000);
  // Windows of the description that look like requirement sections.
  const ctxWindows = desc
    .split(/\n+/)
    .filter((line, i, all) => SKILLS_CONTEXT.test(line) || SKILLS_CONTEXT.test(all[i - 1] ?? "") || /^[•\-*]/.test(line.trim()))
    .join("\n");

  for (const { name, re } of COMPILED) {
    if (re.test(title)) {
      found.add(name);
      continue;
    }
    if (AMBIGUOUS.has(name)) {
      if (re.test(ctxWindows) && !(name === "Go" && !/\bgo(lang)?\b(?!\s+(to|through|beyond|above|live|out|ahead|back|further|deep))/i.test(ctxWindows))) found.add(name);
    } else if (re.test(desc)) {
      found.add(name);
    }
    if (found.size >= max) break;
  }
  // Collapse redundant pairs
  if (found.has("Lambda") && found.has("Serverless")) found.delete("Lambda");
  return [...found];
}

export const SKILL_NAMES = SKILL_DEFS.map((d) => d[0]);
