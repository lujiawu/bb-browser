# Personal Knowledge Collection

A local knowledge collection system built on bb-browser and consumed through OpenCode. It preserves source material, promotes reviewed conclusions into reusable knowledge, and exposes approved workflows as Skills.

## Knowledge Assets

**Evidence**:
An immutable, versioned capture of source material and its provenance. It is the basis for a conclusion, not a conclusion itself.
_Avoid_: raw knowledge, document, source

**Knowledge Card**:
A reviewed, traceable conclusion derived from one or more Evidence versions, including its applicability and source references.
_Avoid_: note, memory, summary

**Candidate Knowledge Card**:
An automatically generated Knowledge Card awaiting review. It is not available for automatic task-time retrieval.
_Avoid_: draft knowledge, unverified card

**Skill Candidate**:
A proposed OpenCode Skill derived from repeatable, evidenced workflow knowledge. It remains inert until explicitly approved.
_Avoid_: auto-generated skill, active skill

**Approved Skill**:
An OpenCode Skill explicitly reviewed and enabled for use. It is an execution capability, not a knowledge record.
_Avoid_: knowledge card, workflow note

## Collection

**Collection Source**:
An approved origin from which Evidence may be captured, initially browser pages in an existing Chrome login session, OpenCode development activity, and code repositories.
_Avoid_: channel, connector

**Collection Policy**:
The rule that determines what a Collection Source retains. For v1, only local-development use is in scope; Chrome and bb-browser own login-session handling, and the system adds no separate credential or redaction layer.
_Avoid_: security policy, login policy

**Review**:
An explicit human decision that promotes a Candidate Knowledge Card or Skill Candidate into its approved counterpart.
_Avoid_: auto-publish, automatic approval

## Library Lifecycle

**Knowledge Library**:
The single, global personal collection of Evidence and Knowledge Cards, organized with project and topic tags rather than copied into individual repositories.
_Avoid_: project knowledge base, per-repository library

**Review Queue**:
The file-backed set of Candidate Knowledge Cards and Skill Candidates managed through explicit `list`, `approve`, and `reject` operations.
_Avoid_: inbox, auto-publish queue

**Evidence Version**:
A new immutable Evidence record created when a Collection Source's content hash changes. An unchanged repeat capture only records that the existing version was seen again.
_Avoid_: overwrite, duplicate capture

**Refresh**:
An explicit collection of a known Collection Source that detects a new Evidence Version and marks affected Knowledge Cards for review without changing approved conclusions.
_Avoid_: overwrite, automatic correction
