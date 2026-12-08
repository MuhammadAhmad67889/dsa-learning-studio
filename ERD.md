# DSA Learning Studio — Entity Relationship Diagram

Source of truth: `prisma/schema.prisma` (PostgreSQL). This document mirrors it;
if they disagree, the schema wins.

## Enums

- **Role**: `GUEST` | `STUDENT` | `INSTRUCTOR` | `ADMIN`
- **SubmissionStatus**: `PENDING` | `RUNNING` | `ACCEPTED` | `WRONG_ANSWER` |
  `TIME_LIMIT_EXCEEDED` | `MEMORY_LIMIT_EXCEEDED` | `RUNTIME_ERROR` | `COMPILE_ERROR`

## Tables

### User
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | cuid |
| email | String, unique | login identity |
| passwordHash | String | scrypt hash, never plaintext |
| role | Role | default `STUDENT` |
| mfaSecret | String, nullable | TOTP secret (Phase 1) |
| mfaEnabled | Boolean | default false |
| emailVerified | Boolean | default false |
| createdAt / updatedAt | DateTime | |

Indexes: `role`, `createdAt`.

### Session
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | cuid |
| tokenHash | String, unique | only the hash is stored, never the token |
| userId | String, FK → User.id | |
| expiresAt | DateTime | |
| revokedAt | DateTime, nullable | set on logout / logout-everywhere |
| ip | String | recorded at login |
| userAgent | String | recorded at login |
| createdAt | DateTime | |

Indexes: `userId`, `expiresAt`. On user delete: cascade.

### PasswordResetToken
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| tokenHash | String, unique | only the hash is stored |
| userId | String, FK → User.id | |
| expiresAt | DateTime | |
| usedAt | DateTime, nullable | single-use |
| createdAt | DateTime | |

Indexes: `userId`, `expiresAt`. On user delete: cascade.

### EmailVerificationCode
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| codeHash | String, unique | only the hash is stored |
| userId | String, FK → User.id | |
| expiresAt | DateTime | |
| usedAt | DateTime, nullable | single-use |
| attempts | Int | default 0, bounds guessing |
| createdAt | DateTime | |

Indexes: `userId`, `expiresAt`. On user delete: cascade.

### MfaRecoveryCode
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| codeHash | String, unique | only the hash is stored |
| userId | String, FK → User.id | |
| usedAt | DateTime, nullable | single-use |
| createdAt | DateTime | |

Index: `userId`. On user delete: cascade.

### AuditEvent
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| userId | String, nullable, FK → User.id | null for anonymous events |
| type | String | e.g. `login.success`, `role.change` |
| outcome | String | e.g. `success`, `failure` |
| resourceId | String, nullable | the thing acted on |
| ip | String, nullable | |
| userAgent | String, nullable | |
| severity | String | e.g. `info`, `warning`, `critical` |
| metadata | Json, nullable | never passwords, tokens, or secrets |
| createdAt | DateTime | |

Indexes: `userId`, `type`, `severity`, `createdAt`. On user delete: set null
(the audit trail survives the user row).

### Module
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| slug | String, unique | e.g. `arrays-and-strings` |
| title | String | |
| description | String | |
| order | Int | display order, 1–8 |

Index: `order`.

### Lesson
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| slug | String, unique | |
| moduleId | String, FK → Module.id | |
| title | String | |
| description | String | |
| order | Int | order inside its module |
| content | Json, nullable | explanation steps + visualization config; null until Phase 3 writes it |
| durationMinutes | Int | |

Indexes: `moduleId`; unique (`moduleId`, `order`). On module delete: cascade.

### Problem
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| slug | String, unique | |
| lessonId | String, FK → Lesson.id | one problem per lesson |
| title | String | |
| description | String | |
| difficulty | String | `easy` / `medium` / `hard` |
| starterCode | String | |
| language | String | e.g. `javascript` |
| timeLimitMs | Int | |
| memoryLimitMb | Int | |

Indexes: `lessonId`, `difficulty`. On lesson delete: cascade.

### TestCase
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| problemId | String, FK → Problem.id | |
| input | String | |
| expectedOutput | String | |
| isHidden | Boolean | default false; hidden cases are never sent to the browser |
| order | Int | |

Index: (`problemId`, `order`). On problem delete: cascade.

### Submission
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| userId | String, FK → User.id | |
| problemId | String, FK → Problem.id | |
| code | String | the submitted source |
| language | String | |
| status | SubmissionStatus | default `PENDING` |
| output | String, nullable | |
| error | String, nullable | |
| runtimeMs | Int, nullable | |
| createdAt | DateTime | |

Indexes: `userId`, `problemId`, `createdAt`. On user/problem delete: cascade.

### Quiz
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| lessonId | String, unique, FK → Lesson.id | one quiz per lesson |

On lesson delete: cascade.

### QuizQuestion
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| quizId | String, FK → Quiz.id | |
| question | String | |
| options | Json | answer choices |
| correctIndex | Int | server-side only; never sent to the browser |
| explanation | String | shown after answering |
| order | Int | |

Index: (`quizId`, `order`). On quiz delete: cascade.

### QuizAttempt
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| userId | String, FK → User.id | |
| quizId | String, FK → Quiz.id | |
| answers | Json | the submitted answer indexes |
| score | Int | computed server-side |
| totalQuestions | Int | |
| completedAt | DateTime | |

Indexes: `userId`, `quizId`, `completedAt`. On user/quiz delete: cascade.

### Progress
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| userId | String, FK → User.id | |
| lessonId | String, FK → Lesson.id | |
| completedAt | DateTime | |

Unique: (`userId`, `lessonId`). Index: `userId`. On user/lesson delete: cascade.

### Bookmark
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| userId | String, FK → User.id | |
| lessonId | String, FK → Lesson.id | |
| createdAt | DateTime | |

Unique: (`userId`, `lessonId`). Index: `userId`. On user/lesson delete: cascade.

### ContentChange
| Column | Type | Notes |
| --- | --- | --- |
| id | String, PK | |
| userId | String, FK → User.id | the instructor/admin who made the change |
| entityType | String | e.g. `Lesson`, `Problem`, `QuizQuestion` |
| entityId | String | |
| action | String | e.g. `create`, `update`, `delete` |
| changes | Json | before/after field values |
| createdAt | DateTime | |

Indexes: `userId`, (`entityType`, `entityId`), `createdAt`.
On user delete: cascade.

## Relationships (summary)

```
User 1──* Session
User 1──* PasswordResetToken
User 1──* EmailVerificationCode
User 1──* MfaRecoveryCode
User 1──* AuditEvent            (nullable, SetNull on delete)
User 1──* Submission
User 1──* QuizAttempt
User 1──* Progress
User 1──* Bookmark
User 1──* ContentChange

Module 1──* Lesson
Lesson 1──* Problem
Lesson 1──1 Quiz
Lesson 1──* Progress
Lesson 1──* Bookmark
Problem 1──* TestCase
Problem 1──* Submission
Quiz 1──* QuizQuestion
Quiz 1──* QuizAttempt
```
