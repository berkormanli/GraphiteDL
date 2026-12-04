import { EmbeddedActionsParser, TokenType } from 'chevrotain';
import * as t from './lexer';
import { GraphiteDiagram, DiagramElement, NodeDefinition, EdgeDefinition, StyleBlock, SequenceAction, NoteDefinition, ERDEntity, ERDRelationship, ERDAttribute, ClassDefinition, ClassRelationship, ClassMember, VariableDefinition, MixinDefinition, ImportDefinition, C4Element, C4Boundary, GanttTask, GanttMilestone, MindMapNode, FlowchartLane, TimelineEvent, TimelinePeriod, GitCommand } from './ast';

/** Tokens that may be used wherever an identifier is expected (keywords are contextual). */
const IDENTIFIER_LIKE: TokenType[] = t.allTokens.filter(tok =>
  tok !== t.IdentifierLike && (tok.CATEGORIES || []).includes(t.IdentifierLike)
);

const EDGE_ARROWS: TokenType[] = [t.RightArrow, t.LeftArrow, t.LongArrow, t.BidirectionalArrow, t.CircleArrow];
const CLASS_ARROWS: TokenType[] = [t.Inheritance, t.Composition, t.Aggregation, t.Realization, t.DottedArrow];
const CARDINALITIES: TokenType[] = [t.OneToMany, t.ManyToOne, t.OneToOne, t.ManyToMany];
const ALL_ARROWS: TokenType[] = [...EDGE_ARROWS, ...CLASS_ARROWS, ...CARDINALITIES];

const isOneOf = (tokenType: TokenType | undefined, set: TokenType[]) => !!tokenType && set.includes(tokenType);

/** Statement keywords of a git graph: never read as an optional commit id. */
const GIT_KEYWORDS: TokenType[] = [t.Commit, t.Branch, t.Checkout, t.Merge, t.Style, t.Set, t.Mixin];

export class GraphiteParser extends EmbeddedActionsParser {
  private currentType: GraphiteDiagram['type'] = 'flowchart';

  constructor() {
    super(t.allTokens);
    this.performSelfAnalysis();
  }

  public diagram = this.RULE('diagram', () => {
    let type: GraphiteDiagram['type'] = 'flowchart';
    const elements: DiagramElement[] = [];
    const push = (el: DiagramElement | DiagramElement[]) => {
      if (Array.isArray(el)) elements.push(...el); else if (el) elements.push(el);
    };

    this.OR([
      { ALT: () => {
        this.CONSUME(t.Flowchart);
        this.currentType = type = 'flowchart';
        this.OPTION(() => { this.CONSUME(t.LCurly); });
        this.MANY(() => { push(this.SUBRULE(this.element)); });
        this.OPTION1(() => { this.CONSUME(t.RCurly); });
      }},
      { ALT: () => {
        this.CONSUME(t.Sequence);
        this.currentType = type = 'sequence';
        this.CONSUME1(t.LCurly);
        this.MANY1(() => { push(this.SUBRULE1(this.element)); });
        this.CONSUME1(t.RCurly);
      }},
      { ALT: () => {
        this.CONSUME(t.ERD);
        this.currentType = type = 'erd';
        this.CONSUME2(t.LCurly);
        this.MANY2(() => { push(this.SUBRULE2(this.element)); });
        this.CONSUME2(t.RCurly);
      }},
      { ALT: () => {
        this.CONSUME(t.Class);
        this.currentType = type = 'class';
        this.CONSUME3(t.LCurly);
        this.MANY3(() => { push(this.SUBRULE(this.classElement)); });
        this.CONSUME3(t.RCurly);
      }},
      { ALT: () => {
        this.CONSUME(t.State);
        this.currentType = type = 'state';
        this.CONSUME4(t.LCurly);
        this.MANY5(() => { push(this.SUBRULE5(this.element)); });
        this.CONSUME4(t.RCurly);
      }},
      { ALT: () => {
        this.CONSUME(t.C4);
        this.currentType = type = 'c4';
        this.CONSUME5(t.LCurly);
        this.MANY6(() => { push(this.SUBRULE6(this.element)); });
        this.CONSUME5(t.RCurly);
      }},
      { ALT: () => {
        this.CONSUME(t.Gantt);
        this.currentType = type = 'gantt';
        this.CONSUME6(t.LCurly);
        this.MANY7(() => { push(this.SUBRULE7(this.element)); });
        this.CONSUME6(t.RCurly);
      }},
      { ALT: () => {
        this.CONSUME(t.MindMap);
        this.currentType = type = 'mindmap';
        this.CONSUME7(t.LCurly);
        this.MANY8(() => { push(this.SUBRULE8(this.element)); });
        this.CONSUME7(t.RCurly);
      }},
      { ALT: () => {
        this.CONSUME(t.Net);
        this.currentType = type = 'net';
        this.CONSUME8(t.LCurly);
        this.MANY9(() => { push(this.SUBRULE9(this.element)); });
        this.CONSUME8(t.RCurly);
      }},
      { ALT: () => {
        this.CONSUME(t.Timeline);
        this.currentType = type = 'timeline';
        this.CONSUME9(t.LCurly);
        this.many(10, () => { push(this.SUBRULE(this.timelineElement)); });
        this.CONSUME9(t.RCurly);
      }},
      { ALT: () => {
        this.CONSUME(t.GitGraph);
        this.currentType = type = 'gitgraph';
        this.consume(10, t.LCurly);
        this.many(11, () => { push(this.SUBRULE(this.gitElement)); });
        this.consume(10, t.RCurly);
      }},
      {
        GATE: () => !this.isDiagramHeader(),
        ALT: () => {
          this.currentType = type = 'flowchart';
          this.MANY4(() => { push(this.SUBRULE4(this.element)); });
        }
      }
    ]);

    return { type, elements } as GraphiteDiagram;
  });

  /** A diagram keyword immediately followed by `{` starts a typed diagram. */
  private isDiagramHeader(): boolean {
    const la1 = this.LA(1).tokenType;
    if (la1 === t.Flowchart) return true;
    const headers = [t.Sequence, t.ERD, t.Class, t.State, t.C4, t.Gantt, t.MindMap, t.Net, t.Timeline, t.GitGraph];
    return headers.includes(la1) && this.LA(2).tokenType === t.LCurly;
  }

  private classElement = this.RULE('classElement', () => {
    return this.OR([
      { ALT: () => this.SUBRULE(this.styleBlock) },
      { ALT: () => this.SUBRULE(this.variableDefinition) },
      { ALT: () => this.SUBRULE(this.mixinDefinition) },
      { ALT: () => this.SUBRULE(this.importDefinition) },
      { ALT: () => this.SUBRULE(this.noteDefinition) },
      {
        GATE: () => this.isRelationshipLookahead(),
        ALT: () => this.SUBRULE(this.classRelationship)
      },
      {
        ALT: () => this.SUBRULE(this.classDefinition)
      }
    ]);
  });

  /** Statements allowed in a timeline body */
  private timelineElement = this.RULE('timelineElement', () => {
    return this.OR([
      { ALT: () => this.SUBRULE(this.timelineEvent) },
      { ALT: () => this.SUBRULE(this.timelinePeriod) },
      { ALT: () => this.SUBRULE(this.styleBlock) },
      { ALT: () => this.SUBRULE(this.variableDefinition) },
      { ALT: () => this.SUBRULE(this.mixinDefinition) },
      { ALT: () => this.SUBRULE(this.importDefinition) }
    ]);
  });

  /** Statements allowed in a git graph body */
  private gitElement = this.RULE('gitElement', () => {
    return this.OR([
      { ALT: () => this.SUBRULE(this.gitCommand) },
      { ALT: () => this.SUBRULE(this.styleBlock) },
      { ALT: () => this.SUBRULE(this.variableDefinition) },
      { ALT: () => this.SUBRULE(this.mixinDefinition) },
      { ALT: () => this.SUBRULE(this.importDefinition) }
    ]);
  });

  private element = this.RULE('element', () => {
    return this.OR([
      {
        GATE: () => this.currentType === 'mindmap' && isOneOf(this.LA(1).tokenType, IDENTIFIER_LIKE),
        ALT: () => this.SUBRULE(this.mindMapNode)
      },
      {
        GATE: () => this.currentType === 'flowchart' && this.LA(1).tokenType === t.Lane && isOneOf(this.LA(2).tokenType, IDENTIFIER_LIKE),
        ALT: () => this.SUBRULE(this.flowchartLane)
      },
      { ALT: () => this.SUBRULE(this.styleBlock) },
      { ALT: () => this.SUBRULE(this.variableDefinition) },
      { ALT: () => this.SUBRULE(this.mixinDefinition) },
      { ALT: () => this.SUBRULE(this.importDefinition) },
      {
        GATE: () => this.notEdgeAhead(),
        ALT: () => this.SUBRULE(this.c4Element)
      },
      {
        GATE: () => this.notEdgeAhead(),
        ALT: () => this.SUBRULE(this.c4Boundary)
      },
      {
        GATE: () => this.notEdgeAhead(),
        ALT: () => this.SUBRULE(this.ganttTask)
      },
      {
        GATE: () => this.notEdgeAhead(),
        ALT: () => this.SUBRULE(this.ganttMilestone)
      },
      {
        GATE: () => this.notEdgeAhead(),
        ALT: () => this.SUBRULE(this.sequenceAction)
      },
      {
        GATE: () => this.notEdgeAhead(),
        ALT: () => this.SUBRULE(this.noteDefinition)
      },
      {
        GATE: () => this.currentType === 'class' && this.isBlockLookahead(),
        ALT: () => this.SUBRULE(this.classDefinition)
      },
      {
        GATE: () => this.currentType === 'erd' && isOneOf(this.LA(1).tokenType, IDENTIFIER_LIKE) && this.LA(2).tokenType === t.LCurly,
        ALT: () => this.SUBRULE(this.erdEntity)
      },
      {
        GATE: () => this.currentType === 'state' && this.isBlockLookahead(),
        ALT: () => this.SUBRULE(this.stateDefinition)
      },
      {
        GATE: () => this.isCardinalityLookahead(),
        ALT: () => this.SUBRULE(this.erdRelationship)
      },
      {
        GATE: () => this.currentType === 'class' && this.isClassArrowLookahead(),
        ALT: () => this.SUBRULE1(this.classRelationship)
      },
      {
        GATE: () => this.isEdgeLookahead(),
        ALT: () => this.SUBRULE(this.edgeChain)
      },
      {
        ALT: () => this.SUBRULE(this.nodeDefinition)
      }
    ]);
  });

  /** `Name {` or `class Name {` / `state Name {` */
  private isBlockLookahead(): boolean {
    const la1 = this.LA(1).tokenType;
    const la2 = this.LA(2).tokenType;
    const la3 = this.LA(3).tokenType;
    if ((la1 === t.Class || la1 === t.State || la1 === t.Interface) && isOneOf(la2, IDENTIFIER_LIKE) && la3 === t.LCurly) return true;
    if (la1 === t.Abstract && la2 === t.Class && isOneOf(la3, IDENTIFIER_LIKE)) return true;
    if (la1 === t.Abstract && isOneOf(la2, IDENTIFIER_LIKE) && la3 === t.LCurly) return true;
    return isOneOf(la1, IDENTIFIER_LIKE) && la2 === t.LCurly;
  }

  private isEdgeStart(tokenType: TokenType): boolean {
    return isOneOf(tokenType, IDENTIFIER_LIKE) || tokenType === t.StarPoint;
  }

  /** `a -> b` or `a "Label" -> b` */
  private isEdgeLookahead(): boolean {
    if (!this.isEdgeStart(this.LA(1).tokenType)) return false;
    const la2 = this.LA(2).tokenType;
    if (isOneOf(la2, EDGE_ARROWS)) return true;
    return la2 === t.StringLiteral && isOneOf(this.LA(3).tokenType, EDGE_ARROWS);
  }

  /** Keywords (`system`, `task`, `note`...) may also be used as node ids in edges. */
  private notEdgeAhead(): boolean {
    return !this.isEdgeLookahead() && !this.isRelationshipLookahead();
  }

  private isCardinalityLookahead(): boolean {
    return this.isEdgeStart(this.LA(1).tokenType) && isOneOf(this.LA(2).tokenType, CARDINALITIES);
  }

  private isClassArrowLookahead(): boolean {
    return this.isEdgeStart(this.LA(1).tokenType) && isOneOf(this.LA(2).tokenType, CLASS_ARROWS);
  }

  private isRelationshipLookahead(): boolean {
    return this.isEdgeStart(this.LA(1).tokenType) && isOneOf(this.LA(2).tokenType, ALL_ARROWS);
  }

  private c4Element = this.RULE('c4Element', () => {
    const c4Type = this.OR([
      { ALT: () => { this.CONSUME(t.Person); return 'person'; } },
      { ALT: () => { this.CONSUME(t.System); return 'system'; } },
      { ALT: () => { this.CONSUME(t.Container); return 'container'; } },
      { ALT: () => { this.CONSUME(t.Component); return 'component'; } }
    ]) as C4Element['c4Type'];

    const id = this.SUBRULE(this.anyIdentifier);
    let label = id;
    this.OPTION(() => {
      label = this.CONSUME(t.StringLiteral).image.slice(1, -1);
    });

    let properties: Record<string, string> = {};
    this.OPTION1(() => {
      properties = this.SUBRULE(this.propertyList);
    });

    return {
      type: 'c4-element',
      c4Type,
      id,
      label,
      description: properties.description,
      technology: properties.technology,
      properties
    } as C4Element;
  });

  private c4Boundary = this.RULE('c4Boundary', () => {
    this.CONSUME(t.Boundary);
    const id = this.SUBRULE(this.anyIdentifier);
    let label = id;
    this.OPTION(() => {
      label = this.CONSUME(t.StringLiteral).image.slice(1, -1);
    });

    let properties: Record<string, string> | undefined;
    this.OPTION1(() => {
      properties = this.SUBRULE(this.propertyList);
    });

    const elements: DiagramElement[] = [];
    this.CONSUME(t.LCurly);
    this.MANY(() => {
      const el = this.SUBRULE(this.element);
      if (Array.isArray(el)) elements.push(...el); else elements.push(el);
    });
    this.CONSUME(t.RCurly);

    const boundary: C4Boundary = { type: 'c4-boundary', id, label, children: elements };
    if (properties) (boundary as any).properties = properties;
    return boundary;
  });

  private ganttTask = this.RULE('ganttTask', () => {
    this.CONSUME(t.Task);
    const id = this.SUBRULE(this.anyIdentifier);
    let label = id;
    this.OPTION(() => {
      label = this.CONSUME(t.StringLiteral).image.slice(1, -1);
    });

    let properties: Record<string, string> = {};
    this.OPTION1(() => {
      properties = this.SUBRULE(this.propertyList);
    });

    const deps: string[] = [];
    this.OPTION2(() => {
      this.CONSUME(t.DependsOn);
      this.CONSUME(t.Colon);
      deps.push(this.SUBRULE1(this.anyIdentifier));
      this.MANY(() => {
        this.CONSUME(t.Comma);
        deps.push(this.SUBRULE2(this.anyIdentifier));
      });
    });

    const propDeps = typeof properties.dependsOn === 'string'
      ? properties.dependsOn.split(',').map(d => d.trim()).filter(Boolean)
      : [];

    return {
      type: 'gantt-task',
      id,
      label,
      start: properties.start,
      duration: properties.duration,
      dependencies: Array.from(new Set([...propDeps, ...deps])),
      properties
    } as GanttTask;
  });

  private ganttMilestone = this.RULE('ganttMilestone', () => {
    this.CONSUME(t.Milestone);
    const id = this.SUBRULE(this.anyIdentifier);
    let label = id;
    this.OPTION(() => {
      label = this.CONSUME(t.StringLiteral).image.slice(1, -1);
    });
    let properties: Record<string, string> | undefined;
    let at = '';
    this.OR([
      { ALT: () => {
        this.CONSUME(t.Colon);
        at = this.SUBRULE(this.scalarValue);
      }},
      { ALT: () => {
        properties = this.SUBRULE(this.propertyList);
        at = properties.at || properties.start || '';
      }}
    ]);
    const milestone: GanttMilestone = { type: 'gantt-milestone', id, label, at };
    if (properties) milestone.properties = properties;
    return milestone;
  });

  private mindMapNode = this.RULE('mindMapNode', () => {
    const id = this.SUBRULE(this.anyIdentifier);
    let label = id;
    this.OPTION(() => {
      label = this.CONSUME(t.StringLiteral).image.slice(1, -1);
    });

    const children: MindMapNode[] = [];
    this.OPTION1(() => {
      this.CONSUME(t.LCurly);
      this.MANY(() => {
        children.push(this.SUBRULE(this.mindMapNode));
      });
      this.CONSUME(t.RCurly);
    });

    return { type: 'mindmap-node', id, label, children } as MindMapNode;
  });

  /** `lane id "Label" [props] { ...nodes and edges... }` */
  private flowchartLane = this.RULE('flowchartLane', () => {
    this.CONSUME(t.Lane);
    const id = this.SUBRULE(this.anyIdentifier);
    let label = id;
    this.OPTION(() => {
      label = this.CONSUME(t.StringLiteral).image.slice(1, -1);
    });
    let properties: Record<string, string> | undefined;
    this.OPTION1(() => {
      properties = this.SUBRULE(this.propertyList);
    });
    const children: DiagramElement[] = [];
    this.CONSUME(t.LCurly);
    this.MANY(() => {
      const el = this.SUBRULE(this.element);
      if (Array.isArray(el)) children.push(...el); else children.push(el);
    });
    this.CONSUME(t.RCurly);
    const lane: FlowchartLane = { type: 'lane', id, label, children };
    if (properties) lane.properties = properties;
    return lane;
  });

  /** `event id "Label" : "2024-03-01" [props]` or `event id "Label" [at: 1969]` */
  private timelineEvent = this.RULE('timelineEvent', () => {
    this.CONSUME(t.Event);
    const id = this.SUBRULE(this.anyIdentifier);
    let label = id;
    this.OPTION(() => {
      label = this.CONSUME(t.StringLiteral).image.slice(1, -1);
    });
    let at = '';
    this.OPTION1(() => {
      this.CONSUME(t.Colon);
      at = this.SUBRULE(this.scalarValue);
    });
    let properties: Record<string, string> | undefined;
    this.OPTION2(() => {
      properties = this.SUBRULE(this.propertyList);
    });
    const event: TimelineEvent = { type: 'timeline-event', id, label, at: at || properties?.at || properties?.date || '' };
    if (properties) event.properties = properties;
    return event;
  });

  /** `period id "Label" [start: "2024-01-01", end: "2024-03-31"]` (or `duration: 6w` instead of `end`) */
  private timelinePeriod = this.RULE('timelinePeriod', () => {
    this.CONSUME(t.Period);
    const id = this.SUBRULE(this.anyIdentifier);
    let label = id;
    this.OPTION(() => {
      label = this.CONSUME(t.StringLiteral).image.slice(1, -1);
    });
    let properties: Record<string, string> = {};
    this.OPTION1(() => {
      properties = this.SUBRULE(this.propertyList);
    });
    const period: TimelinePeriod = { type: 'timeline-period', id, label, start: properties.start ?? properties.from ?? '', properties };
    const end = properties.end ?? properties.to;
    if (end !== undefined) period.end = end;
    if (properties.duration !== undefined) period.duration = properties.duration;
    return period;
  });

  /** A branch name: an identifier or a quoted name such as `"feature/login"` */
  private gitRef = this.RULE('gitRef', () => {
    return this.OR([
      { ALT: () => this.SUBRULE(this.anyIdentifier) },
      { ALT: () => this.CONSUME(t.StringLiteral).image.slice(1, -1) }
    ]);
  });

  /**
   * Git graph statements, applied in order:
   *   commit [id] ["message"] [props]
   *   branch name [from: ref]
   *   checkout name
   *   merge name [id] ["message"] [props]
   * The optional id and message must be on the same line as the keyword.
   */
  private gitCommand = this.RULE('gitCommand', () => {
    const sameLine = (keyword: { startLine?: number }) => this.LA(1).startLine === keyword.startLine;
    const optionalId = (keyword: { startLine?: number }) =>
      sameLine(keyword) && isOneOf(this.LA(1).tokenType, IDENTIFIER_LIKE) && !isOneOf(this.LA(1).tokenType, GIT_KEYWORDS);

    return this.OR([
      { ALT: () => {
        const keyword = this.CONSUME(t.Commit);
        const cmd: GitCommand = { type: 'git', command: 'commit' };
        this.OPTION({ GATE: () => optionalId(keyword), DEF: () => { cmd.id = this.SUBRULE(this.anyIdentifier); } });
        this.OPTION1({ GATE: () => sameLine(keyword), DEF: () => { cmd.message = this.CONSUME(t.StringLiteral).image.slice(1, -1); } });
        this.OPTION2(() => { cmd.properties = this.SUBRULE(this.propertyList); });
        return cmd;
      }},
      { ALT: () => {
        this.CONSUME(t.Branch);
        const cmd: GitCommand = { type: 'git', command: 'branch', id: this.SUBRULE(this.gitRef) };
        this.OPTION3(() => { cmd.properties = this.SUBRULE1(this.propertyList); });
        return cmd;
      }},
      { ALT: () => {
        this.CONSUME(t.Checkout);
        return { type: 'git', command: 'checkout', id: this.SUBRULE1(this.gitRef) } as GitCommand;
      }},
      { ALT: () => {
        const keyword = this.CONSUME(t.Merge);
        const cmd: GitCommand = { type: 'git', command: 'merge', ref: this.SUBRULE2(this.gitRef) };
        this.OPTION4({ GATE: () => optionalId(keyword), DEF: () => { cmd.id = this.SUBRULE1(this.anyIdentifier); } });
        this.OPTION5({ GATE: () => sameLine(keyword), DEF: () => { cmd.message = this.CONSUME1(t.StringLiteral).image.slice(1, -1); } });
        this.OPTION6(() => { cmd.properties = this.SUBRULE2(this.propertyList); });
        return cmd;
      }}
    ]);
  });

  private stateDefinition = this.RULE('stateDefinition', () => {
    this.OPTION(() => { this.CONSUME(t.State); });
    const id = this.SUBRULE(this.anyIdentifier);
    const elements: DiagramElement[] = [];

    this.CONSUME(t.LCurly);
    this.MANY(() => {
      const el = this.SUBRULE(this.element);
      if (Array.isArray(el)) elements.push(...el); else elements.push(el);
    });
    this.CONSUME(t.RCurly);

    return { type: 'node', id, children: elements } as NodeDefinition;
  });

  private erdRelationship = this.RULE('erdRelationship', () => {
    const from = this.SUBRULE(this.edgeEndpointId);
    const cardinality = this.OR([
      { ALT: () => this.CONSUME(t.OneToMany).image },
      { ALT: () => this.CONSUME(t.ManyToOne).image },
      { ALT: () => this.CONSUME(t.OneToOne).image },
      { ALT: () => this.CONSUME(t.ManyToMany).image }
    ]);
    const to = this.SUBRULE1(this.edgeEndpointId);
    let label: string | undefined;
    this.OPTION(() => {
      label = this.SUBRULE(this.edgeLabel);
    });
    return { type: 'relationship', from, to, cardinality, label } as ERDRelationship;
  });

  private erdEntity = this.RULE('erdEntity', () => {
    const id = this.SUBRULE(this.anyIdentifier);
    const attributes: ERDAttribute[] = [];

    this.CONSUME(t.LCurly);
    this.MANY(() => {
      let isPrimaryKey = false;
      this.OPTION(() => {
        this.CONSUME(t.PK);
        isPrimaryKey = true;
      });

      const name = this.SUBRULE1(this.anyIdentifier);
      let dataType: string | undefined;
      this.OPTION1(() => {
        this.CONSUME(t.Colon);
        dataType = this.SUBRULE(this.typeReference);
      });
      attributes.push({ name, dataType, isPrimaryKey });
    });
    this.CONSUME(t.RCurly);

    return { type: 'entity', id, attributes } as ERDEntity;
  });

  private classDefinition = this.RULE('classDefinition', () => {
    let stereotype: ClassDefinition['stereotype'];
    this.OPTION(() => {
      this.OR([
        { ALT: () => { this.CONSUME(t.Class); } },
        { ALT: () => { this.CONSUME(t.Interface); stereotype = 'interface'; } },
        { ALT: () => { this.CONSUME(t.Abstract); this.OPTION1(() => this.CONSUME1(t.Class)); stereotype = 'abstract'; } }
      ]);
    });
    const id = this.SUBRULE(this.anyIdentifier);
    const fields: ClassMember[] = [];
    const methods: ClassMember[] = [];

    this.CONSUME(t.LCurly);
    this.MANY(() => {
      const member = this.SUBRULE(this.classMember);
      if (member.parameters !== undefined) {
        methods.push(member);
      } else {
        fields.push(member);
      }
    });
    this.CONSUME(t.RCurly);

    const def: ClassDefinition = { type: 'class-def', id, fields, methods };
    if (stereotype) def.stereotype = stereotype;
    return def;
  });

  private classMember = this.RULE('classMember', () => {
    let visibility: ClassMember['visibility'];
    this.OPTION(() => {
      visibility = this.OR([
        { ALT: () => { this.CONSUME(t.Public); return '+'; } },
        { ALT: () => { this.CONSUME(t.Private); return '-'; } },
        { ALT: () => { this.CONSUME(t.Protected); return '#'; } },
        { ALT: () => { this.CONSUME(t.Package); return '~'; } }
      ]) as ClassMember['visibility'];
    });

    const name = this.SUBRULE(this.anyIdentifier);
    let parameters: string | undefined;
    let type: string | undefined;

    this.OPTION1(() => {
      this.CONSUME(t.LRound);
      parameters = '';
      this.OPTION2(() => {
        parameters = this.OR1([
          { ALT: () => this.CONSUME(t.StringLiteral).image.slice(1, -1) },
          { ALT: () => this.SUBRULE(this.parameterList) }
        ]);
      });
      this.CONSUME(t.RRound);
    });

    this.OPTION3(() => {
      this.CONSUME(t.Colon);
      type = this.SUBRULE1(this.typeReference);
    });

    return { visibility, name, type, parameters } as ClassMember;
  });

  /** `a, b: string, c: User[]` */
  private parameterList = this.RULE('parameterList', () => {
    const params: string[] = [];
    this.AT_LEAST_ONE_SEP({
      SEP: t.Comma,
      DEF: () => {
        let param = this.SUBRULE(this.anyIdentifier);
        this.OPTION(() => {
          this.CONSUME(t.Colon);
          param += `: ${this.SUBRULE(this.typeReference)}`;
        });
        params.push(param);
      }
    });
    return params.join(', ');
  });

  /** A type name, optionally an array type (`string`, `User[]`), or a quoted type (`"Map<string, User>"`) */
  private typeReference = this.RULE('typeReference', () => {
    return this.OR([
      { ALT: () => this.CONSUME(t.StringLiteral).image.slice(1, -1) },
      { ALT: () => {
        let type = this.SUBRULE(this.anyIdentifier);
        this.MANY(() => {
          this.CONSUME(t.LSquare);
          this.CONSUME(t.RSquare);
          type += '[]';
        });
        return type;
      }}
    ]);
  });

  private classRelationship = this.RULE('classRelationship', () => {
    const from = this.SUBRULE(this.edgeEndpointId);
    let cardinality: string | undefined;
    const relType = this.OR([
      { ALT: () => this.CONSUME(t.Inheritance).image },
      { ALT: () => this.CONSUME(t.Composition).image },
      { ALT: () => this.CONSUME(t.Aggregation).image },
      { ALT: () => this.CONSUME(t.Realization).image },
      { ALT: () => this.CONSUME(t.DottedArrow).image },
      { ALT: () => { this.CONSUME(t.LongArrow); return '-->'; } },
      { ALT: () => { this.CONSUME(t.RightArrow); return '-->'; } },
      { ALT: () => { this.CONSUME(t.OneToMany); cardinality = '||--o{'; return '-->'; } },
      { ALT: () => { this.CONSUME(t.ManyToOne); cardinality = 'o{--||'; return '-->'; } },
      { ALT: () => { this.CONSUME(t.OneToOne); cardinality = '||--||'; return '-->'; } },
      { ALT: () => { this.CONSUME(t.ManyToMany); cardinality = 'o{--o{'; return '-->'; } }
    ]) as ClassRelationship['relType'];
    const to = this.SUBRULE1(this.edgeEndpointId);
    let label: string | undefined;
    this.OPTION(() => {
      label = this.SUBRULE(this.edgeLabel);
    });
    const rel: ClassRelationship = { type: 'class-rel', from, to, relType, label };
    if (cardinality) rel.cardinality = cardinality;
    return rel;
  });

  private nodeDefinition = this.RULE('nodeDefinition', () => {
    this.OPTION(() => { this.CONSUME(t.Node); });
    const id = this.SUBRULE(this.anyIdentifier);
    let label: string | undefined;
    let shape: string | undefined;

    this.OPTION1(() => {
      const labelToken = this.CONSUME(t.StringLiteral);
      label = labelToken.image.slice(1, -1);
    });

    this.OPTION2(() => {
      shape = this.SUBRULE(this.shapeSpec);
    });

    let properties: Record<string, string> = {};
    this.OPTION3(() => {
      properties = this.SUBRULE(this.propertyList);
    });

    const elements: DiagramElement[] = [];
    let hadBlock = false;
    this.OPTION4(() => {
      this.CONSUME(t.LCurly);
      hadBlock = true;
      this.MANY(() => {
        const el = this.SUBRULE(this.element);
        if (Array.isArray(el)) elements.push(...el); else elements.push(el);
      });
      this.CONSUME(t.RCurly);
    });

    // `id "Label" {}` - an empty block is the diamond (decision) shape
    if (hadBlock && elements.length === 0 && !shape) {
      shape = '{}';
    }

    return {
      type: 'node',
      id,
      label,
      shape,
      properties,
      children: elements.length > 0 ? elements : undefined
    } as NodeDefinition;
  });

  private shapeSpec = this.RULE('shapeSpec', () => {
    return this.OR([
      { GATE: () => this.LA(2).tokenType === t.RSquare, ALT: () => { this.CONSUME(t.LSquare); this.CONSUME(t.RSquare); return '[]'; } },
      { ALT: () => { this.CONSUME(t.LRound); this.CONSUME(t.RRound); return '()'; } },
      { ALT: () => { this.CONSUME(t.LDoubleSquare); this.CONSUME(t.RDoubleSquare); return '[[]]'; } },
      { ALT: () => { this.CONSUME(t.LParenSquare); this.CONSUME(t.RParenSquare); return '[( )]'; } },
      { ALT: () => { this.CONSUME(t.LDoubleRound); this.CONSUME(t.RDoubleRound); return '(())'; } }
    ]) as string;
  });

  /**
   * Edges, optionally chained and with inline endpoint labels:
   *   a -> b
   *   a "Start" -> b "Middle" -> c "End" : "label" [props]
   */
  private edgeChain = this.RULE('edgeChain', () => {
    const results: DiagramElement[] = [];
    const endpoints: string[] = [];
    const arrows: EdgeDefinition['arrowType'][] = [];

    const addEndpointLabel = (id: string, label: string | undefined) => {
      if (label !== undefined) results.push({ type: 'node', id, label } as NodeDefinition);
    };

    let firstLabel: string | undefined;
    const first = this.SUBRULE(this.edgeEndpointId);
    this.OPTION(() => { firstLabel = this.CONSUME(t.StringLiteral).image.slice(1, -1); });
    endpoints.push(first);
    addEndpointLabel(first, firstLabel);

    this.AT_LEAST_ONE(() => {
      arrows.push(this.SUBRULE(this.edgeArrow));
      const id = this.SUBRULE1(this.edgeEndpointId);
      let endpointLabel: string | undefined;
      // A string directly after an endpoint is that endpoint's label (edge labels use `:`)
      this.OPTION1(() => { endpointLabel = this.CONSUME1(t.StringLiteral).image.slice(1, -1); });
      endpoints.push(id);
      addEndpointLabel(id, endpointLabel);
    });

    let label: string | undefined;
    this.OPTION2(() => {
      label = this.SUBRULE(this.edgeLabel);
    });

    let properties: Record<string, string> = {};
    this.OPTION3(() => {
      properties = this.SUBRULE(this.propertyList);
    });

    if (label === undefined && properties.label) {
      label = properties.label;
    }

    for (let i = 0; i < arrows.length; i++) {
      const isLast = i === arrows.length - 1;
      results.push({
        type: 'edge',
        from: endpoints[i],
        to: endpoints[i + 1],
        arrowType: arrows[i],
        label: isLast ? label : undefined,
        properties: isLast ? properties : {}
      } as EdgeDefinition);
    }

    // Keep the old single-element return shape for simple edges
    return (results.length === 1 ? results[0] : results) as any;
  });

  private edgeArrow = this.RULE('edgeArrow', () => {
    return this.OR([
      { ALT: () => { this.CONSUME(t.RightArrow); return '->'; } },
      { ALT: () => { this.CONSUME(t.LeftArrow); return '<--'; } },
      { ALT: () => { this.CONSUME(t.LongArrow); return '-->'; } },
      { ALT: () => { this.CONSUME(t.BidirectionalArrow); return '<->'; } },
      { ALT: () => { this.CONSUME(t.CircleArrow); return '--o'; } }
    ]) as EdgeDefinition['arrowType'];
  });

  private edgeEndpointId = this.RULE('edgeEndpointId', () => {
    return this.SUBRULE(this.anyIdentifier);
  });

  /**
   * `: "quoted label"` or `: unquoted words on the same line`
   */
  private edgeLabel = this.RULE('edgeLabel', () => {
    const colon = this.CONSUME(t.Colon);
    return this.OR([
      { ALT: () => this.CONSUME(t.StringLiteral).image.slice(1, -1) },
      { ALT: () => {
        const words: string[] = [];
        const line = colon.startLine;
        words.push(this.SUBRULE(this.labelWord));
        this.MANY({
          GATE: () => this.LA(1).startLine === line &&
            (isOneOf(this.LA(1).tokenType, IDENTIFIER_LIKE) || this.LA(1).tokenType === t.NumberLiteral),
          DEF: () => { words.push(this.SUBRULE1(this.labelWord)); }
        });
        return words.join(' ');
      }}
    ]);
  });

  private labelWord = this.RULE('labelWord', () => {
    return this.OR([
      { ALT: () => this.SUBRULE(this.anyIdentifier) },
      { ALT: () => this.CONSUME(t.NumberLiteral).image }
    ]);
  });

  private anyIdentifier = this.RULE('anyIdentifier', () => {
    return this.CONSUME(t.IdentifierLike).image;
  });

  /** A property/variable value: identifier, number or string */
  private scalarValue = this.RULE('scalarValue', () => {
    return this.OR([
      { ALT: () => this.SUBRULE(this.anyIdentifier) },
      { ALT: () => {
        const num = this.CONSUME(t.NumberLiteral);
        let value = num.image;
        // A unit written directly after a number (`2w`, `5d`, `10px`) belongs to the value
        this.OPTION({
          GATE: () => this.LA(1).tokenType === t.Identifier && this.LA(1).startOffset === num.endOffset! + 1,
          DEF: () => { value += this.CONSUME(t.Identifier).image; }
        });
        return value;
      }},
      { ALT: () => this.CONSUME(t.StringLiteral).image.slice(1, -1) }
    ]);
  });

  /**
   * `[key: value, key2: "value", list: a, b, c]`
   * A comma followed by a bare value (not `key:`) continues the previous value as a list.
   */
  private propertyList = this.RULE('propertyList', () => {
    this.CONSUME(t.LSquare);
    const properties: Record<string, string> = {};
    let lastKey: string | undefined;

    const property = (idx: number) => {
      const key = idx === 0 ? this.SUBRULE(this.anyIdentifier) : this.SUBRULE1(this.anyIdentifier);
      if (idx === 0) this.CONSUME(t.Colon); else this.CONSUME1(t.Colon);
      const value = idx === 0 ? this.SUBRULE(this.scalarValue) : this.SUBRULE1(this.scalarValue);
      properties[key] = value;
      lastKey = key;
    };

    this.OPTION(() => property(0));
    this.MANY(() => {
      this.CONSUME(t.Comma);
      this.OR([
        {
          GATE: () => this.LA(2).tokenType === t.Colon,
          ALT: () => property(1)
        },
        {
          ALT: () => {
            const value = this.SUBRULE2(this.scalarValue);
            if (lastKey !== undefined) {
              properties[lastKey] = `${properties[lastKey]}, ${value}`;
            }
          }
        }
      ]);
    });

    this.CONSUME(t.RSquare);
    return properties;
  });

  private variableDefinition = this.RULE('variableDefinition', () => {
    this.CONSUME(t.Set);
    const name = this.SUBRULE(this.anyIdentifier);
    this.CONSUME(t.Equals);
    const value = this.SUBRULE(this.scalarValue);
    return { type: 'variable', name, value } as VariableDefinition;
  });

  private mixinDefinition = this.RULE('mixinDefinition', () => {
    this.CONSUME(t.Mixin);
    const name = this.SUBRULE(this.anyIdentifier);
    this.CONSUME(t.LCurly);
    const styles: Record<string, string> = {};
    this.MANY_SEP({
      SEP: t.Comma,
      DEF: () => {
        const key = this.SUBRULE1(this.anyIdentifier);
        this.CONSUME(t.Colon);
        styles[key] = this.SUBRULE(this.scalarValue);
      }
    });
    this.CONSUME(t.RCurly);
    return { type: 'mixin', name, styles } as MixinDefinition;
  });

  private importDefinition = this.RULE('importDefinition', () => {
    this.CONSUME(t.Import);
    const path = this.CONSUME(t.StringLiteral).image.slice(1, -1);
    return { type: 'import', path } as ImportDefinition;
  });

  private sequenceAction = this.RULE('sequenceAction', () => {
    const action = this.OR([
      { ALT: () => this.CONSUME(t.Activate).image },
      { ALT: () => this.CONSUME(t.Deactivate).image }
    ]) as 'activate' | 'deactivate';

    const target = this.SUBRULE(this.anyIdentifier);
    return { type: 'action', action, target } as SequenceAction;
  });

  private noteDefinition = this.RULE('noteDefinition', () => {
    this.CONSUME(t.Note);
    const target = this.SUBRULE(this.anyIdentifier);
    const textToken = this.CONSUME(t.StringLiteral);
    const text = textToken.image.slice(1, -1);

    return { type: 'note', target, text } as NoteDefinition;
  });

  private styleBlock = this.RULE('styleBlock', () => {
    this.CONSUME(t.Style);
    const target = this.SUBRULE(this.anyIdentifier);
    this.CONSUME(t.LCurly);

    const styles: Record<string, string> = {};
    this.MANY_SEP({
      SEP: t.Comma,
      DEF: () => {
        const key = this.SUBRULE1(this.anyIdentifier);
        this.CONSUME(t.Colon);
        styles[key] = this.SUBRULE(this.scalarValue);
      }
    });

    this.CONSUME(t.RCurly);

    return {
      type: 'style',
      target,
      styles
    } as StyleBlock;
  });
}

